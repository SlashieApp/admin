import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { AdminOpsSummary, PopularTaskCategories } from '@/graphql/operations'

import { checkAiKey, createAdminMcpClient } from './client'
import { aiKeyCheckFromError } from './keyCheck'

const KEY = 'slashie_ak_working-key-for-tests'

type Sent = { authorization: string | null; query: string }

/** Stands in for Apollo. Records what was sent and answers with `payload`. */
function stubApollo(payload: unknown, status = 200) {
  const sent: Sent[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (_url: string, init: RequestInit) => {
      const headers = new Headers(init.headers)
      sent.push({
        authorization: headers.get('authorization'),
        query: (JSON.parse(String(init.body)) as { query: string }).query,
      })
      return new Response(JSON.stringify(payload), { status })
    }),
  )
  return sent
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('createAdminMcpClient', () => {
  it('sends admin operations with the assistant\'s own key', async () => {
    const sent = stubApollo({ data: { adminOpsSummary: {} } })
    await createAdminMcpClient(KEY).graphql(AdminOpsSummary, {})
    expect(sent).toHaveLength(1)
    expect(sent[0]?.authorization).toBe(`Bearer ${KEY}`)
    expect(sent[0]?.query).toContain('adminOpsSummary')
  })

  it('sends a public operation with no credential at all', async () => {
    const sent = stubApollo({ data: { popularTaskCategories: [] } })
    await createAdminMcpClient(KEY).publicGraphql(PopularTaskCategories, {
      first: 5,
    })
    expect(sent[0]?.authorization).toBeNull()
  })

  it('does not read a token from the environment', async () => {
    const sent = stubApollo({ data: { adminOpsSummary: {} } })
    vi.stubEnv('ADMIN_GRAPHQL_TOKEN', 'eyJ.old.cookie')
    vi.stubEnv('ADMIN_MCP_TOKEN', 'old-shared-secret')
    try {
      await createAdminMcpClient(KEY).graphql(AdminOpsSummary, {})
    } finally {
      vi.unstubAllEnvs()
    }
    expect(JSON.stringify(sent)).not.toContain('old')
  })
})

describe('checkAiKey', () => {
  it('asks Apollo with the key as the bearer value', async () => {
    const sent = stubApollo({ data: { adminAiKeyCheck: { id: '1', name: 'A' } } })
    expect(await checkAiKey(KEY)).toBe('ok')
    expect(sent[0]?.authorization).toBe(`Bearer ${KEY}`)
    expect(sent[0]?.query).toContain('adminAiKeyCheck')
  })

  it('is refused for a wrong or revoked key, or a maker who is no longer an admin', async () => {
    for (const message of ['UNAUTHENTICATED', 'NOT_ADMIN', 'ACCOUNT_DISABLED']) {
      stubApollo({ errors: [{ message }] })
      expect(await checkAiKey(KEY)).toBe('refused')
    }
  })

  it('is unavailable, never ok, for any other answer', async () => {
    stubApollo({ errors: [{ message: 'Something went wrong. Try again.' }] })
    expect(await checkAiKey(KEY)).toBe('unavailable')
    stubApollo({ errors: [{ message: 'Cannot query field "adminAiKeyCheck"' }] }, 400)
    expect(await checkAiKey(KEY)).toBe('unavailable')
    stubApollo({})
    expect(await checkAiKey(KEY)).toBe('unavailable')
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('fetch failed')
      }),
    )
    expect(await checkAiKey(KEY)).toBe('unavailable')
  })
})

describe('aiKeyCheckFromError', () => {
  it('treats only known refusals as refused', () => {
    expect(aiKeyCheckFromError(new Error('UNAUTHENTICATED'))).toBe('refused')
    expect(aiKeyCheckFromError(new Error('NOT_ADMIN'))).toBe('refused')
    expect(aiKeyCheckFromError(new Error('GraphQL HTTP 502'))).toBe('unavailable')
    expect(aiKeyCheckFromError('UNAUTHENTICATED')).toBe('unavailable')
    expect(aiKeyCheckFromError(null)).toBe('unavailable')
  })
})
