import { vi } from 'vitest'

export type SentRequest = {
  method: string
  url: URL
  headers: Headers
  body: Record<string, unknown>
}

/** Stands in for a provider: records each request and answers from the list. */
export function fakeProvider(
  ...answers: Array<{ status?: number; body: unknown } | Error>
) {
  const sent: SentRequest[] = []
  const queue = [...answers]
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      sent.push({
        method: init?.method ?? 'GET',
        url: new URL(String(input instanceof Request ? input.url : input)),
        headers: new Headers(init?.headers),
        body: init?.body ? JSON.parse(String(init.body)) : {},
      })
      const answer = queue.length > 1 ? queue.shift() : queue[0]
      if (answer instanceof Error) throw answer
      return new Response(JSON.stringify(answer?.body), {
        status: answer?.status ?? 200,
        // The SDKs wait and try again on 429 and 5xx. Not in a test.
        headers: { 'content-type': 'application/json', 'x-should-retry': 'false' },
      })
    }),
  )
  return sent
}

/** The key a request carried, whichever header the provider reads it from. */
export function sentKey(request: SentRequest | undefined): string | null {
  const bearer = request?.headers.get('authorization')
  return bearer ? bearer.replace(/^Bearer /, '') : (request?.headers.get('x-api-key') ?? null)
}
