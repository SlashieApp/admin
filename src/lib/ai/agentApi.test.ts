import { afterEach, describe, expect, it, vi } from 'vitest'

import { askAgent, loadModels, makeChange } from './agentApi'

vi.mock('@/lib/authCookie', () => ({ getAuthToken: () => 'my-sign-in' }))
vi.mock('@/lib/env', () => ({ graphqlOrigin: () => 'https://api.example.com' }))

const CALL = { id: 'c1', name: 'set_user_disabled', args: { id: 'u1', disabled: true } }
const REQUEST = { keyId: 'k1', model: 'm', messages: [{ role: 'user' as const, text: 'Hi' }] }

function answer(status: number, body: unknown) {
  const stub = vi.fn<typeof fetch>(
    async () => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status }),
  )
  vi.stubGlobal('fetch', stub)
  return stub
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('askAgent', () => {
  it('posts the chat to the API, with the admin’s own sign-in', async () => {
    const stub = answer(200, { stop: 'done' })
    const { signal } = new AbortController()
    expect(await askAgent(REQUEST, signal)).toEqual({ stop: 'done' })
    expect(stub).toHaveBeenCalledWith(
      'https://api.example.com/ai/chat',
      expect.objectContaining({ method: 'POST', body: JSON.stringify(REQUEST), signal }),
    )
    const headers = new Headers(stub.mock.calls[0]?.[1]?.headers)
    expect(headers.get('authorization')).toBe('Bearer my-sign-in')
    expect(headers.get('content-type')).toBe('application/json')
  })

  it('reads an answer that was kept open with spaces', async () => {
    answer(200, `   ${JSON.stringify({ stop: 'done' })}`)
    expect(await askAgent(REQUEST, new AbortController().signal)).toEqual({ stop: 'done' })
  })

  it('knows an error that came after the answer had begun', async () => {
    answer(200, `  ${JSON.stringify({ error: 'xAI (Grok) is busy.' })}`)
    await expect(askAgent(REQUEST, new AbortController().signal)).rejects.toThrow(
      'xAI (Grok) is busy.',
    )
  })

  it.each([
    [502, { error: 'xAI (Grok) is busy.' }, 'xAI (Grok) is busy.'],
    [413, 'Request Entity Too Large', 'This chat has grown too long. Start a new chat.'],
    [504, '<html>', 'That took too long. Try again, or pick a faster model.'],
    [500, '<html>', 'Something went wrong. Try again.'],
    [200, '   ', 'Something went wrong. Try again.'],
  ])('puts a %i in words', async (status, body, words) => {
    answer(status, body)
    await expect(askAgent(REQUEST, new AbortController().signal)).rejects.toThrow(words)
  })

  it('says when the API cannot be reached', async () => {
    vi.stubGlobal('fetch', async () => {
      throw new TypeError('Failed to fetch')
    })
    await expect(askAgent(REQUEST, new AbortController().signal)).rejects.toThrow(
      'No connection. Check it and try again.',
    )
  })
})

describe('makeChange', () => {
  it('sends the one call and gives its result', async () => {
    const result = { id: 'c1', name: CALL.name, text: '{}', isError: false }
    const stub = answer(200, { result })
    expect(await makeChange(CALL)).toEqual(result)
    expect(stub).toHaveBeenCalledWith(
      'https://api.example.com/ai/confirm',
      expect.objectContaining({ body: JSON.stringify({ call: CALL }) }),
    )
  })

  it('says nothing changed when it was turned away', async () => {
    answer(401, { error: 'Your session has ended. Sign in again.' })
    expect(await makeChange(CALL)).toEqual({
      id: 'c1',
      name: CALL.name,
      text: 'Your session has ended. Sign in again. Nothing was changed.',
      isError: true,
    })
  })

  it('never claims to know when no answer came back', async () => {
    const unsure =
      'No answer came back, so this may or may not have happened. Check before you try again.'
    answer(504, '<html>')
    expect(await makeChange(CALL)).toMatchObject({ isError: true, text: unsure })
    // An error that came late: the change may have been made by then.
    answer(200, { error: 'Something went wrong. Try again.' })
    expect(await makeChange(CALL)).toMatchObject({ isError: true, text: unsure })
    vi.stubGlobal('fetch', async () => {
      throw new TypeError('Failed to fetch')
    })
    expect(await makeChange(CALL)).toMatchObject({ isError: true, text: unsure })
  })
})

describe('loadModels', () => {
  it('asks for one key’s models', async () => {
    const stub = answer(200, { models: [{ id: 'm', label: 'M' }] })
    expect(await loadModels('k 1')).toEqual([{ id: 'm', label: 'M' }])
    expect(stub.mock.calls[0]?.[0]).toBe('https://api.example.com/ai/models?key=k%201')
  })
})
