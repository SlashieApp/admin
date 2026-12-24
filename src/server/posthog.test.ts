import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

/** The `auth` cookie the request carries. Undefined: none. */
const cookie = vi.hoisted(() => ({ value: undefined as string | undefined }))
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: () => (cookie.value === undefined ? undefined : { value: cookie.value }),
  }),
}))

import { GET as personRoute } from '@/app/api/admin/posthog/person/route'
import { GET as taskRoute } from '@/app/api/admin/posthog/task/route'
import type { AdminOpsRange } from '@/lib/opsRange'
import { createAdminMcpClient } from '@/server/mcp/client'
import { fetchDashboardProductMetrics } from '@/server/posthog'

const POSTHOG = 'https://posthog.example'
const ADMIN = 'an-admins-sign-in'
const CUSTOMER = 'a-customers-sign-in'
const SEEN = 'quote_send_success'
/** What PostHog answers: the days with visitors, and else what people did. */
const DID = [[SEEN, 3, 1]]
let visitors: [day: string, users: number][]

/** What was asked of PostHog, and with which sign-in the API was asked. */
let posthog: string[]
let api: (string | null)[]
let apiDown: boolean

/** Stands in for the API, which alone knows who is an admin, and for PostHog. */
beforeEach(() => {
  posthog = []
  api = []
  apiDown = false
  visitors = []
  cookie.value = undefined
  vi.stubEnv('POSTHOG_HOST', POSTHOG)
  vi.stubEnv('POSTHOG_PROJECT_ID', '1')
  vi.stubEnv('POSTHOG_PERSONAL_API_KEY', 'made-up')
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit) => {
      if (String(url).startsWith(POSTHOG)) {
        const body = String(init.body)
        posthog.push(body)
        return Response.json({
          results: body.includes('$pageview') && !body.includes(SEEN) ? visitors : DID,
        })
      }
      if (apiDown) throw new TypeError('fetch failed')
      const sent = new Headers(init.headers).get('authorization')
      api.push(sent)
      if (sent === `Bearer ${ADMIN}`) {
        return Response.json({ data: { adminFeedbackSummary: { total: 0 } } })
      }
      const message = sent === `Bearer ${CUSTOMER}` ? 'NOT_ADMIN' : 'UNAUTHENTICATED'
      return Response.json({ data: null, errors: [{ message }] })
    }),
  )
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

const get = (path: string) => new Request(`https://admin.example${path}`)

const ROUTES = [
  ['a person', () => personRoute(get('/api/admin/posthog/person?userId=u1&email=a@example.com'))],
  ['a task', () => taskRoute(get('/api/admin/posthog/task?taskId=t1'))],
] as const

describe.each(ROUTES)('the analytics of %s (BE-175)', (_what, read) => {
  it.each([
    ['nobody signed in', undefined, 401],
    ['a made-up cookie', 'not-a-real-sign-in', 401],
    ['a customer or a worker', CUSTOMER, 403],
  ])('%s: nothing, and PostHog is not asked', async (_who, value, status) => {
    cookie.value = value
    const response = await read()
    expect(response.status).toBe(status)
    expect(await response.text()).not.toContain(SEEN)
    expect(posthog).toEqual([])
  })

  it('no answer from the API counts as no', async () => {
    cookie.value = ADMIN
    apiDown = true
    const response = await read()
    expect(response.status).toBe(503)
    expect(posthog).toEqual([])
  })

  it('an admin reads it, and nothing on the way keeps a copy', async () => {
    cookie.value = ADMIN
    const response = await read()
    expect(response.status).toBe(200)
    expect(await response.text()).toContain(SEEN)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(api).toEqual([`Bearer ${ADMIN}`])
    expect(posthog).toHaveLength(2)
  })
})

describe('the website numbers on the dashboard (BE-175)', () => {
  it.each([
    ['nobody signed in', null],
    ['a made-up sign-in', 'not-a-real-sign-in'],
    ['a customer or a worker', CUSTOMER],
  ])('%s: nothing, and PostHog is not asked', async (_who, token) => {
    await expect(fetchDashboardProductMetrics('LAST_7_DAYS', token)).rejects.toThrow()
    expect(posthog).toEqual([])
  })

  it('an admin reads them', async () => {
    const numbers = await fetchDashboardProductMetrics('LAST_7_DAYS', ADMIN)
    expect(numbers.totals).toEqual([{ event: SEEN, count: 3, users: 1 }])
  })

  it('says nothing of the set-up to anyone else', async () => {
    vi.stubEnv('POSTHOG_PERSONAL_API_KEY', '')
    await expect(fetchDashboardProductMetrics('LAST_7_DAYS', null)).rejects.toThrow()
    expect(await fetchDashboardProductMetrics('LAST_7_DAYS', ADMIN)).toMatchObject({
      configured: false,
    })
  })
})

describe('the people on the website each day', () => {
  function readAt(now: string, range: AdminOpsRange) {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(now) })
    return fetchDashboardProductMetrics(range, ADMIN)
  }

  it('has every day, and a 0 where nobody came', async () => {
    visitors = [
      ['2026-12-10', 17],
      ['2026-12-17', 22],
      ['2026-12-23', 41],
      // Read for the first day, and not a part of either period.
      ['2026-12-09', 99],
    ]
    const { dau } = await readAt('2026-12-23T12:00:00Z', 'LAST_7_DAYS')
    expect(dau).toHaveLength(7)
    expect(dau[0]).toEqual({
      day: '2026-12-17',
      users: 22,
      before: { day: '2026-12-10', users: 17 },
    })
    expect(dau[1]).toEqual({
      day: '2026-12-18',
      users: 0,
      before: { day: '2026-12-11', users: 0 },
    })
    expect(dau[6]).toMatchObject({ day: '2026-12-23', users: 41 })
  })

  it('takes the day in London, also in the hour after midnight there', async () => {
    const { dau } = await readAt('2026-07-01T23:30:00Z', 'LAST_7_DAYS')
    expect(dau.at(-1)?.day).toBe('2026-07-02')
    const asked = posthog.find((body) => body.includes('AS day'))
    expect(asked).toContain("toTimeZone(timestamp, 'Europe/London')")
  })

  it('does not compare with a day that never was', async () => {
    const { dau } = await readAt('2026-12-31T12:00:00Z', 'THIS_MONTH')
    expect(dau).toHaveLength(31)
    expect(dau.at(-1)).toEqual({ day: '2026-12-31', users: 0, before: null })
  })

  it.each([
    ['LAST_7_DAYS', '2026-12-23T12:00:00Z', 14],
    ['LAST_30_DAYS', '2026-12-23T12:00:00Z', 60],
    ['THIS_MONTH', '2026-12-23T12:00:00Z', 53],
    ['LAST_MONTH', '2027-01-31T12:00:00Z', 92],
  ] as const)('asks for %s back to its first day', async (range, now, days) => {
    await readAt(now, range)
    const asked = posthog.find((body) => body.includes('AS day'))
    expect(asked).toContain(`now() - INTERVAL ${days} DAY`)
  })
})

describe('an assistant with an AI key', () => {
  it('is asked about on every read, like any other', async () => {
    const reads = (key: string) => {
      const client = createAdminMcpClient(key)
      return [
        client.dashboardProduct('LAST_7_DAYS'),
        client.personAnalytics({ userId: 'u1' }),
        client.taskAnalytics('t1'),
      ]
    }
    const refused = await Promise.allSettled(reads('slashie_ak_revoked'))
    expect(refused.map((r) => r.status)).toEqual(['rejected', 'rejected', 'rejected'])
    expect(posthog).toEqual([])
    await Promise.all(reads(ADMIN))
    expect(posthog).toHaveLength(6)
  })
})
