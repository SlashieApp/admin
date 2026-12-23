import { beforeEach, describe, expect, it, vi } from 'vitest'

import { apolloClient } from './apollo'
import { itemKey, type FeedbackItem, type ReportItem } from './inbox'
import { loadItem, loadPile, settledSources, statusOf } from './inboxData'

vi.mock('./apollo', () => ({ apolloClient: { query: vi.fn() } }))

type Asked = Record<string, unknown>

/** The API, with an answer for what was asked. */
function answer(reply: (variables: Asked) => unknown) {
  vi.mocked(apolloClient.query).mockImplementation((async ({
    variables,
  }: {
    variables: Asked
  }) => ({ data: reply(variables) })) as never)
}

beforeEach(() => {
  vi.mocked(apolloClient.query).mockReset()
})

describe('loadPile', () => {
  it('reads what is open and what was seen, down to the last page', async () => {
    const asked: Asked[] = []
    answer((variables) => {
      asked.push(variables)
      const { status, after } = variables
      const goesOn = status === 'OPEN' && !after
      return {
        adminReports: {
          items: [{ id: `${status}-${after ?? 'first'}`, status }],
          nextCursor: goesOn ? 'c1' : null,
        },
      }
    })
    const pile = await loadPile('reports')
    expect(pile.items.map(itemKey).sort()).toEqual([
      'reports:OPEN-c1',
      'reports:OPEN-first',
      'reports:REVIEWED-first',
    ])
    expect(pile.isCut).toBe(false)
    expect(asked).toHaveLength(3)
  })

  it('has one once that was marked as seen between the two reads', async () => {
    answer(({ status }) => ({
      adminFeedbacks: { items: [{ id: 'f1', status, message: 'Hi' }] },
    }))
    const pile = await loadPile('feedback')
    expect(pile.items.map(itemKey)).toEqual(['feedback:f1'])
  })

  it('stops at some point, and says so', async () => {
    let page = 0
    answer(() => {
      page += 1
      return { adminUsers: { items: [{ id: `u${page}` }], nextCursor: 'more' } }
    })
    const pile = await loadPile('checks')
    expect(pile.isCut).toBe(true)
    expect(pile.items).toHaveLength(10)
  })
})

describe('loadItem', () => {
  it('finds one report by its id, whatever its status', async () => {
    answer(({ id }) => ({ adminReports: { items: [{ id }] } }))
    expect(await loadItem('reports:r1')).toEqual({
      kind: 'reports',
      row: { id: 'r1' },
    })
  })

  it('is null when it is gone, and for someone who is no worker', async () => {
    answer(() => ({ adminFeedbacks: { items: [] } }))
    expect(await loadItem('feedback:f1')).toBeNull()
    answer(() => ({ adminUsers: { items: [{ id: 'u1', worker: null }] } }))
    expect(await loadItem('checks:u1')).toBeNull()
  })
})

describe('settledSources', () => {
  const PLAIN = { status: null, about: null, category: null }

  it('has every way a report and a message is settled', () => {
    expect(
      settledSources({ ...PLAIN, tab: 'all' }).map(
        ({ kind, status }) => `${kind} ${status}`,
      ),
    ).toEqual([
      'reports ACTIONED',
      'reports DISMISSED',
      'feedback REPLIED',
      'feedback DISMISSED',
    ])
    // The API has no list of the checks that are done.
    expect(settledSources({ ...PLAIN, tab: 'checks' })).toEqual([])
  })

  it('goes by the filters of the tab', () => {
    expect(settledSources({ ...PLAIN, tab: 'reports', about: 'TASK' })).toEqual([
      { kind: 'reports', status: 'ACTIONED', targetType: 'TASK' },
      { kind: 'reports', status: 'DISMISSED', targetType: 'TASK' },
    ])
    expect(
      settledSources({
        ...PLAIN,
        tab: 'feedback',
        status: 'REPLIED',
        category: 'BUG',
      }),
    ).toEqual([{ kind: 'feedback', status: 'REPLIED', category: 'BUG' }])
  })
})

describe('statusOf', () => {
  it('is the way back to the status an item has now', () => {
    const report = { kind: 'reports', row: { id: 'r1', status: 'REVIEWED' } }
    expect(statusOf(report as ReportItem)).toEqual({
      kind: 'reports',
      id: 'r1',
      status: 'REVIEWED',
    })
    const message = { kind: 'feedback', row: { id: 'f1', status: 'OPEN' } }
    expect(statusOf(message as FeedbackItem)).toEqual({
      kind: 'feedback',
      id: 'f1',
      status: 'OPEN',
    })
  })
})
