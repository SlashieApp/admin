import { getAuthToken } from '@/lib/authCookie'
import { graphqlOrigin } from '@/lib/env'

import type { ChatReply, ChatRequest, ModelChoice, ToolCall, ToolResult } from './chat'

/**
 * The agent is in Slashie's API (`/ai` there), which holds the providers' keys.
 * The panel sends the admin's own sign-in with each question.
 */

const UNSURE =
  'No answer came back, so this may or may not have happened. Check before you try again.'

/** Answers that come from the host and not from our own code have no words. */
const HOST_WORDS: Record<number, string> = {
  413: 'This chat has grown too long. Start a new chat.',
  504: 'That took too long. Try again, or pick a faster model.',
}

class AnswerError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message)
  }
}

export function askAgent(request: ChatRequest, signal: AbortSignal): Promise<ChatReply> {
  return call<ChatReply>('/ai/chat', { ...post(request), signal })
}

export async function loadModels(keyId: string): Promise<ModelChoice[]> {
  const path = `/ai/models?key=${encodeURIComponent(keyId)}`
  return (await call<{ models: ModelChoice[] }>(path)).models
}

/**
 * Makes one confirmed change. It never throws: whatever happened is a result
 * the admin and the model both read. Only a clear "no" from the API means that
 * nothing changed.
 */
export async function makeChange(change: ToolCall): Promise<ToolResult> {
  try {
    const { result } = await call<{ result: ToolResult }>(
      '/ai/confirm',
      post({ call: change }),
    )
    return result
  } catch (error) {
    const turnedAway =
      error instanceof AnswerError && error.status >= 400 && error.status < 500
    return {
      id: change.id,
      name: change.name,
      text: turnedAway ? `${error.message} Nothing was changed.` : UNSURE,
      isError: true,
    }
  }
}

function post(body: unknown): RequestInit {
  return {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  }
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers)
  headers.set('authorization', `Bearer ${getAuthToken() ?? ''}`)
  let response: Response
  let text: string
  try {
    response = await fetch(`${graphqlOrigin()}${path}`, { ...init, headers })
    text = await response.text()
  } catch {
    throw new Error('No connection. Check it and try again.')
  }
  const body = parsed(text)
  // An answer that takes long starts as a 200 before anyone knows how it ends,
  // so a late error is known only by what it says.
  if (response.ok && body && body.error === undefined) return body as T
  throw new AnswerError(
    typeof body?.error === 'string'
      ? body.error
      : (HOST_WORDS[response.status] ?? 'Something went wrong. Try again.'),
    response.status,
  )
}

/** Null for anything that is not one of the API's own answers. */
function parsed(text: string): { error?: unknown } | null {
  try {
    const body: unknown = JSON.parse(text)
    return typeof body === 'object' ? body : null
  } catch {
    return null
  }
}
