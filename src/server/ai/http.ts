import type { LlmProvider } from '@codegen/schema'

import type { ChatMessage, ChatRequest, ToolCall } from '@/lib/ai/chat'
import type { AdminMcpClient } from '@/server/mcp/types'

import { runConfirmed } from './agentTools'
import { AgentError, providerError } from './errors'
import type { LlmAdapter } from './providers/types'
import { agentStep } from './step'

/** What the routes need from outside, so a test can stand in for it. */
export type AgentAccess = {
  /** The admin's own sign-in, from their cookie. */
  token(): Promise<string | null>
  /** Refuses anyone who is not an admin. */
  openKey(id: string, token: string): Promise<{ key: string; provider: LlmProvider }>
  clientFor(token: string): AdminMcpClient
  adapterFor(provider: LlmProvider): LlmAdapter
}

/** The host ends a route after 300 seconds. This leaves time to say so. */
const TIME_LIMIT_MS = 270_000

/** One step of a chat. The key and the model are the admin's choice each time. */
export function handleChat(request: Request, access: AgentAccess): Promise<Response> {
  return answer(async () => {
    const chat = readChat(await ownJson(request))
    const token = await signedIn(access)
    const { key, provider } = await access.openKey(chat.keyId, token)
    try {
      return await agentStep({
        adapter: access.adapterFor(provider),
        client: access.clientFor(token),
        key,
        model: chat.model,
        messages: chat.messages,
        signal: limited(request),
      })
    } catch (error) {
      throw providerError(error, provider, key)
    }
  })
}

/**
 * One change, after the admin's click. It runs with the admin's own sign-in,
 * so the API decides whether they may.
 */
export function handleConfirm(request: Request, access: AgentAccess): Promise<Response> {
  return answer(async () => {
    const body = await ownJson(request)
    if (!isRecord(body) || !isCall(body.call)) {
      throw new AgentError('This change could not be read. Ask the agent again.', 400)
    }
    const token = await signedIn(access)
    return { result: await runConfirmed(access.clientFor(token), body.call) }
  })
}

export function handleModels(request: Request, access: AgentAccess): Promise<Response> {
  return answer(async () => {
    const id = new URL(request.url).searchParams.get('key')?.trim()
    if (!id) throw new AgentError('Pick a key first.', 400)
    const token = await signedIn(access)
    const { key, provider } = await access.openKey(id, token)
    try {
      return { models: await access.adapterFor(provider).models(key, limited(request)) }
    } catch (error) {
      throw providerError(error, provider, key)
    }
  })
}

async function answer(work: () => Promise<unknown>): Promise<Response> {
  try {
    return json(await work(), 200)
  } catch (error) {
    if (error instanceof AgentError) return json({ error: error.message }, error.status)
    return json({ error: 'Something went wrong. Try again.' }, 500)
  }
}

function json(body: unknown, status: number): Response {
  return Response.json(body, { status, headers: { 'cache-control': 'no-store' } })
}

/** The admin pressing Stop, or the time limit, whichever is first. */
function limited(request: Request): AbortSignal {
  return AbortSignal.any([request.signal, AbortSignal.timeout(TIME_LIMIT_MS)])
}

async function signedIn(access: AgentAccess): Promise<string> {
  const token = await access.token()
  if (!token) throw new AgentError('Your session has ended. Sign in again.', 401)
  return token
}

/**
 * The body of a request this panel's own page sent. The sign-in is a cookie,
 * so another site could make a browser send it: a page elsewhere has another
 * `Origin`, and a plain form cannot send JSON.
 */
async function ownJson(request: Request): Promise<unknown> {
  if (!isOwnOrigin(request)) {
    throw new AgentError('Only the admin panel may call this.', 403)
  }
  const type = request.headers.get('content-type')?.toLowerCase() ?? ''
  if (!type.includes('application/json')) {
    throw new AgentError('Send JSON.', 415)
  }
  return request.json().catch(() => null)
}

function isOwnOrigin(request: Request): boolean {
  const origin = request.headers.get('origin')
  const host = request.headers.get('host')
  if (!origin || !host) return false
  return URL.canParse(origin) && new URL(origin).host === host
}

function readChat(body: unknown): ChatRequest {
  if (
    isRecord(body) &&
    typeof body.keyId === 'string' &&
    body.keyId &&
    typeof body.model === 'string' &&
    /^\S{1,200}$/.test(body.model) &&
    Array.isArray(body.messages) &&
    body.messages.every(isMessage) &&
    // The model answers the admin or its tools, never itself.
    ['user', 'tools'].includes(body.messages.at(-1)?.role ?? '')
  ) {
    return { keyId: body.keyId, model: body.model, messages: body.messages }
  }
  throw new AgentError('This chat could not be read. Start a new chat.', 400)
}

function isMessage(value: unknown): value is ChatMessage {
  if (!isRecord(value)) return false
  switch (value.role) {
    case 'user':
      return isText(value.text) && (value.context === undefined || isText(value.context))
    case 'assistant':
      return isText(value.text) && Array.isArray(value.calls) && value.calls.every(isCall)
    case 'tools':
      return (
        Array.isArray(value.results) &&
        value.results.every(
          (result) =>
            isRecord(result) && isText(result.id) && isText(result.name) && isText(result.text),
        )
      )
    default:
      return false
  }
}

function isCall(value: unknown): value is ToolCall {
  return isRecord(value) && isText(value.id) && isText(value.name) && isRecord(value.args)
}

function isText(value: unknown): value is string {
  return typeof value === 'string'
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
