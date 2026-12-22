import { LlmProvider } from '@codegen/schema'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { openLlmKey } from './llmKey'

const SECRET = 'made-up-shared-secret-of-32-characters-or-more'

function stubApi(payload: unknown) {
  const sent: Array<{ headers: Headers; body: { query: string; variables: unknown } }> = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (_url: string, init: RequestInit) => {
      sent.push({ headers: new Headers(init.headers), body: JSON.parse(String(init.body)) })
      return new Response(JSON.stringify(payload))
    }),
  )
  return sent
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('openLlmKey', () => {
  it('asks the API with the admin’s sign-in and proof that this is the panel’s server', async () => {
    vi.stubEnv('ADMIN_SERVER_SECRET', ` ${SECRET} `)
    const sent = stubApi({
      data: {
        adminOpenLlmKey: {
          key: 'sk-raw',
          llmKey: { id: 'k1', provider: 'XAI', label: 'Mine', defaultModel: null },
        },
      },
    })
    expect(await openLlmKey('k1', 'admin-jwt')).toEqual({
      key: 'sk-raw',
      provider: LlmProvider.Xai,
    })
    expect(sent[0]?.headers.get('authorization')).toBe('Bearer admin-jwt')
    expect(sent[0]?.headers.get('x-admin-server-secret')).toBe(SECRET)
    expect(sent[0]?.body.variables).toEqual({ id: 'k1' })
  })

  it('says what is missing when this server has no secret, and asks nothing', async () => {
    vi.stubEnv('ADMIN_SERVER_SECRET', '')
    const sent = stubApi({})
    await expect(openLlmKey('k1', 'admin-jwt')).rejects.toMatchObject({
      status: 503,
      message: expect.stringContaining('ADMIN_SERVER_SECRET'),
    })
    expect(sent).toEqual([])
  })

  it.each([
    ['LLM_KEY_SERVER_ONLY', 503, 'ADMIN_SERVER_SECRET'],
    ['UNAUTHENTICATED', 401, 'Sign in again'],
    ['NOT_ADMIN', 403, 'not a Slashie admin'],
    ['LLM_KEY_NOT_FOUND', 404, 'no longer exists'],
    ['LLM_KEY_UNREADABLE', 409, 'Replace it'],
    ['SOMETHING_ELSE', 502, 'could not be opened'],
  ])('puts %s in plain words', async (code, status, words) => {
    vi.stubEnv('ADMIN_SERVER_SECRET', SECRET)
    stubApi({ errors: [{ message: code }] })
    await expect(openLlmKey('k1', 'admin-jwt')).rejects.toMatchObject({
      status,
      message: expect.stringContaining(words),
    })
  })
})
