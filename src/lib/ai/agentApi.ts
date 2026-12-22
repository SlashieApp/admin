import type { ChatReply, ChatRequest, ModelChoice, ToolCall, ToolResult } from './chat'

/** The panel's own server, which holds the keys while it works (`/api/ai`). */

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
  return call<ChatReply>('/api/ai/chat', { ...post(request), signal })
}

export async function loadModels(keyId: string): Promise<ModelChoice[]> {
  const url = `/api/ai/models?key=${encodeURIComponent(keyId)}`
  return (await call<{ models: ModelChoice[] }>(url)).models
}

/**
 * Makes one confirmed change. It never throws: whatever happened is a result
 * the admin and the model both read. Only a clear "no" from our server means
 * that nothing changed.
 */
export async function makeChange(change: ToolCall): Promise<ToolResult> {
  try {
    const { result } = await call<{ result: ToolResult }>(
      '/api/ai/confirm',
      post({ call: change }),
    )
    return result
  } catch (error) {
    const turnedAway = error instanceof AnswerError && error.status < 500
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

async function call<T>(url: string, init?: RequestInit): Promise<T> {
  let response: Response
  try {
    response = await fetch(url, init)
  } catch {
    throw new Error('No connection. Check it and try again.')
  }
  if (response.ok) return (await response.json()) as T
  const body = (await response.json().catch(() => null)) as { error?: string } | null
  throw new AnswerError(
    body?.error ?? HOST_WORDS[response.status] ?? 'Something went wrong. Try again.',
    response.status,
  )
}
