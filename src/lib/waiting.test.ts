import { describe, expect, it } from 'vitest'

import { INBOX_PATHS, parseInboxView } from './inboxAddress'
import { badgeText, sameCounts, toWaitingCounts } from './waiting'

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
  })

  it('knows when a count has moved on, and leaves out what it does not know', () => {
    const now = { reports: 2, checks: 1, feedback: 4 }
    expect(sameCounts(now, { ...now })).toBe(true)
    expect(sameCounts(now, { ...now, reports: 1 })).toBe(false)
    expect(sameCounts({ checks: 1 }, now)).toBe(true)
    expect(sameCounts({ checks: 0 }, now)).toBe(false)
  })

  it('keeps a badge short', () => {
    expect(badgeText(7)).toBe('7')
    expect(badgeText(99)).toBe('99')
    expect(badgeText(120)).toBe('99+')
  })
})
