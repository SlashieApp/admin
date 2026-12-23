import { describe, expect, it } from 'vitest'

import { INBOX_PATHS, parseInboxView } from './inboxAddress'
import {
  badgeText,
  sameCounts,
  toWaitingCounts,
  toWaitingItems,
  waitingPhrase,
  waitingTotal,
} from './waiting'

describe('what is waiting', () => {
  // Home counts every open one of a kind, then links to its tab.
  it.each(['reports', 'checks', 'feedback'] as const)(
    'links to all of the %s that wait, and to nothing else',
    (kind) => {
      expect(parseInboxView(INBOX_PATHS[kind], new URLSearchParams())).toEqual({
        tab: kind,
        show: 'waiting',
        status: null,
        about: null,
        category: null,
        open: null,
      })
    },
  )

  it('reads the three counts the API gives', () => {
    const counts = toWaitingCounts({
      adminOpsSummary: { openReports: 2, rightToWorkWaiting: 1 },
      adminFeedbackSummary: { open: 4 },
    })
    expect(counts).toEqual({ reports: 2, checks: 1, feedback: 4 })
    expect(waitingTotal(counts)).toBe(7)
    expect(sameCounts(counts, { ...counts })).toBe(true)
    expect(sameCounts(counts, { ...counts, reports: 1 })).toBe(false)
  })

  it('has no total until the counts are known', () => {
    expect(waitingTotal(null)).toBe(0)
  })

  it('says the count in words', () => {
    expect(waitingPhrase('reports', 1)).toBe('1 open report')
    expect(waitingPhrase('checks', 3)).toBe('3 workers waiting for a check')
    expect(waitingPhrase('feedback', 0)).toBe('No open feedback messages')
  })

  it('keeps a badge short', () => {
    expect(badgeText(7)).toBe('7')
    expect(badgeText(99)).toBe('99')
    expect(badgeText(120)).toBe('99+')
  })
})

describe('toWaitingItems', () => {
  type Source = Parameters<typeof toWaitingItems>[0]
  const source = {
    adminReports: {
      items: [
        {
          id: 'r1',
          targetId: 't1',
          targetType: 'TASK',
          targetLabel: 'Leaky tap',
          reason: 'SCAM',
          status: 'OPEN',
          reporterUserId: 'u1',
          createdAt: '2026-12-22T09:00:00.000Z',
        },
      ],
    },
    adminUsers: {
      items: [{ id: 'u2', email: 'pat@x.com', profile: { name: 'Pat' } }],
    },
    adminFeedbacks: {
      items: [
        {
          id: 'f1',
          email: 'lee@x.com',
          name: 'Lee',
          category: 'BUG',
          message: `The map ${'is slow '.repeat(20)}`,
          status: 'OPEN',
          createdAt: '2026-12-20T09:00:00.000Z',
        },
      ],
    },
  } as unknown as Source
  const items = toWaitingItems(source, Date.parse('2026-12-22T12:00:00.000Z'))

  it('names what each report is about and why it was sent', () => {
    expect(items.reports).toEqual([
      {
        id: 'r1',
        href: '/reports?id=r1',
        title: 'Leaky tap',
        detail: 'Scam · Task · 3 hours ago',
      },
    ])
  })

  it('opens the check itself', () => {
    expect(items.checks).toEqual([
      { id: 'u2', href: '/checks?id=u2', title: 'Pat', detail: 'pat@x.com' },
    ])
  })

  it('opens the message itself, and keeps a long one short here', () => {
    const [first] = items.feedback
    expect(first?.href).toBe('/feedback?id=f1')
    expect(first?.title.length).toBeLessThanOrEqual(80)
    expect(first?.title.endsWith('…')).toBe(true)
    expect(first?.detail).toBe('Lee · Bug · 2 days ago')
  })
})
