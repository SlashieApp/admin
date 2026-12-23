import { describe, expect, it } from 'vitest'

import type { FeedbackRow } from './feedback'
import {
  dueDay,
  dueWords,
  isInView,
  itemKey,
  itemReason,
  itemShow,
  itemState,
  itemTitle,
  itemWords,
  mergeSettled,
  neighbour,
  reviewedGroups,
  settledGroups,
  stepFrom,
  toEntry,
  viewWith,
  waitingGroups,
  waitingSummary,
  type CheckItem,
  type CheckRow,
  type FeedbackItem,
  type InboxItem,
  type ReportItem,
} from './inbox'
import type { InboxView } from './inboxAddress'
import type { ReportRow } from './reports'
import type { RightToWorkView } from './rightToWork'

/** A Wednesday, with the Christmas bank holidays right after it. */
const TODAY = '2026-12-23'

function report(patch: Partial<ReportRow> = {}): ReportItem {
  return {
    kind: 'reports',
    row: {
      id: 'r1',
      status: 'OPEN',
      targetType: 'USER',
      targetId: 'u1',
      targetLabel: 'Robin Example',
      reason: 'HARASSMENT',
      details: null,
      reporterUserId: 'u2',
      reporterEmail: 'wren@example.com',
      reporter: { id: 'u2', email: 'wren@example.com', profile: { name: 'Wren Example' } },
      createdAt: '2026-12-22T11:40:00Z',
      ...patch,
    } as ReportRow,
  }
}

function feedback(patch: Partial<FeedbackRow> = {}): FeedbackItem {
  return {
    kind: 'feedback',
    row: {
      id: 'f1',
      email: 'mika@example.com',
      name: 'Mika Example',
      category: 'BUG',
      rating: null,
      message: 'The map does not load.',
      status: 'OPEN',
      createdAt: '2026-12-21T09:00:00Z',
      ...patch,
    } as FeedbackRow,
  }
}

function check(
  rightToWork: Partial<RightToWorkView> = {},
  patch: Partial<CheckRow> = {},
): CheckItem {
  return {
    kind: 'checks',
    row: {
      id: 'u3',
      email: 'sasha@example.com',
      profile: { name: 'Sasha Example' },
      worker: {
        primaryCategory: 'FURNITURE_ASSEMBLY',
        verification: {
          rightToWork: {
            status: 'PENDING',
            method: 'SHARE_CODE',
            pendingMethod: 'SHARE_CODE',
            submittedAt: '2026-12-21T10:05:00Z',
            recheckDue: false,
            renewalPending: false,
            ...rightToWork,
          },
        },
      },
      ...patch,
    },
  }
}

/** The first right still stands, and a new code was sent. */
const renewal = check({
  status: 'VERIFIED',
  submittedAt: '2025-01-10T10:00:00Z',
  recheckDue: true,
  renewalPending: true,
})

const VIEW: InboxView = {
  tab: 'all',
  show: 'waiting',
  status: null,
  about: null,
  category: null,
  open: null,
}

const entries = (...items: InboxItem[]) =>
  items.map((item) => toEntry(item, TODAY))

describe('what an item says in the list', () => {
  it('names a report by what it is about, and why', () => {
    const item = report({ details: 'They kept writing to me.' })
    expect(itemTitle(item)).toBe('Robin Example')
    expect(itemReason(item)).toBe('Person report · Harassment')
    expect(itemWords(item)).toBe('Wren Example: They kept writing to me.')
    expect(itemWords(report())).toBe('Sent by Wren Example')
  })

  it('names feedback by its first words, and says who sent it', () => {
    expect(itemTitle(feedback())).toBe('The map does not load.')
    expect(itemReason(feedback())).toBe('Bug · Mika Example')
    expect(itemReason(feedback({ category: 'RATING', rating: 4 }))).toBe(
      'Rating 4 of 5 · Mika Example',
    )
    expect(itemWords(feedback())).toBeNull()
  })

  it('names a check by the worker, and says what they sent', () => {
    expect(itemTitle(check())).toBe('Sasha Example')
    expect(itemReason(check())).toBe('Right to work · Share code')
    expect(itemWords(check())).toBe('Furniture assembly. Sent a share code.')
    expect(
      itemReason(check({ pendingMethod: 'MANUAL_PASSPORT' })),
    ).toBe('Right to work · Passport')
    expect(itemWords(renewal)).toBe(
      'Furniture assembly. Sent a new share code.',
    )
  })

  it('never puts a share code or a date of birth in the list', () => {
    const item = check({ shareCode: 'WAAAAAAAA', renewalShareCode: 'WBBBBBBBB' })
    const said = [itemTitle(item), itemReason(item), itemWords(item)].join()
    expect(said).not.toMatch(/WAAAAAAAA|WBBBBBBBB/)
  })

  it('has a key that no other kind can have', () => {
    expect(itemKey(report())).toBe('reports:r1')
    expect(itemKey(check())).toBe('checks:u3')
    expect(itemKey(feedback())).toBe('feedback:f1')
  })
})

describe('where an item stands', () => {
  it('follows the status of a report and of feedback', () => {
    expect(itemShow(report())).toBe('waiting')
    expect(itemShow(report({ status: 'REVIEWED' }))).toBe('reviewed')
    expect(itemShow(report({ status: 'ACTIONED' }))).toBe('settled')
    expect(itemShow(report({ status: 'DISMISSED' }))).toBe('settled')
    expect(itemShow(feedback({ status: 'REPLIED' }))).toBe('settled')
    expect(itemState(report({ status: 'ACTIONED' }))).toBe('Resolved')
    expect(itemState(feedback({ status: 'REPLIED' }))).toBe('Replied')
  })

  it('takes a check as waiting until its result is recorded', () => {
    expect(itemShow(check())).toBe('waiting')
    expect(itemShow(renewal)).toBe('waiting')
    // Recorded here, or by someone else while the page was open.
    expect(itemShow({ ...check(), result: 'passed' })).toBe('settled')
    expect(itemShow(check({ status: 'VERIFIED', pendingMethod: null }))).toBe(
      'settled',
    )
    expect(itemState({ ...check(), result: 'passed' })).toBe('Passed')
    expect(itemState({ ...check(), result: 'failed' })).toBe('Failed')
  })
})

describe('when an item is due', () => {
  it('counts working days: one for a report, two for a check, ten for feedback', () => {
    expect(dueDay(report())).toBe('2026-12-23')
    expect(dueDay(check())).toBe('2026-12-23')
    // Ten days on, without the weekends and the three bank holidays.
    expect(dueDay(feedback())).toBe('2027-01-07')
  })

  it('does not count the days Slashie is closed', () => {
    // Christmas Day is a Friday, and Boxing Day is kept on the Monday.
    expect(dueDay(report({ createdAt: '2026-12-24T15:00:00Z' }))).toBe(
      '2026-12-29',
    )
  })

  it('takes the day it is in the UK', () => {
    expect(dueDay(report({ createdAt: '2026-06-30T23:30:00Z' }))).toBe(
      '2026-07-02',
    )
  })

  it('does not know it for a new check of a right on record (BE-186)', () => {
    expect(dueDay(renewal)).toBeNull()
    expect(toEntry(renewal, TODAY)).toMatchObject({ isDue: false, dueWords: '' })
  })

  it('says it in words', () => {
    expect(dueWords('2026-12-22', TODAY)).toBe('Overdue')
    expect(dueWords('2026-12-23', TODAY)).toBe('Due today')
    expect(dueWords('2026-12-24', TODAY)).toBe('Due tomorrow')
    expect(dueWords('2026-12-29', TODAY)).toBe('Due 29 Dec')
    expect(dueWords('2027-01-07', TODAY)).toMatch(/^Due 7 Jan/)
  })

  it('is no longer due once it is settled', () => {
    expect(toEntry(report({ status: 'ACTIONED' }), TODAY).due).toBeNull()
  })
})

describe('waitingGroups', () => {
  it('puts what is due first, then what has no date, then the rest', () => {
    const groups = waitingGroups(
      entries(
        feedback(),
        feedback({ id: 'f2', createdAt: '2026-12-01T09:00:00Z' }),
        check(),
        renewal,
        report(),
        report({ id: 'r2', createdAt: '2026-12-23T08:00:00Z' }),
      ),
    )
    expect(
      groups.map(({ name, count, entries: rows }) => [
        name,
        count,
        rows.map(({ key }) => key),
      ]),
    ).toEqual([
      // The oldest day first. On the same day a report comes before a check.
      ['Due today', 3, ['feedback:f2', 'reports:r1', 'checks:u3']],
      ['Date not known', 1, ['checks:u3']],
      ['Later', 2, ['reports:r2', 'feedback:f1']],
    ])
  })

  it('leaves out a group with nothing in it', () => {
    expect(waitingGroups([])).toEqual([])
    expect(waitingGroups(entries(feedback())).map(({ name }) => name)).toEqual([
      'Later',
    ])
  })
})

describe('the other lists', () => {
  it('keeps what was seen and not finished in the order it is due', () => {
    const [group] = reviewedGroups(
      entries(
        feedback({ status: 'REVIEWED' }),
        report({ status: 'REVIEWED' }),
      ),
    )
    expect(group?.name).toBe('Reviewed')
    expect(group?.entries.map(({ key }) => key)).toEqual([
      'reports:r1',
      'feedback:f1',
    ])
    expect(reviewedGroups([])).toEqual([])
  })

  it('has what was just settled on top', () => {
    const now = entries(report({ status: 'ACTIONED' }))
    const before = entries(feedback({ status: 'REPLIED' }))
    expect(
      settledGroups(now, before, true).map(({ name, count }) => [name, count]),
    ).toEqual([
      ['Just now', 1],
      ['Earlier', null],
    ])
    expect(
      settledGroups([], before, false).map(({ name, count }) => [name, count]),
    ).toEqual([['Settled', 1]])
  })
})

describe('waitingSummary', () => {
  it('counts what waits and what is due', () => {
    expect(waitingSummary(entries(report(), check(), feedback()))).toBe(
      '3 waiting, 2 due today',
    )
    expect(waitingSummary(entries(feedback()))).toBe('1 waiting')
    expect(waitingSummary([])).toBe('')
  })
})

describe('isInView', () => {
  it('goes by the tab, the status and the kind asked for', () => {
    expect(isInView(report(), VIEW)).toBe(true)
    expect(isInView(report(), { ...VIEW, tab: 'feedback' })).toBe(false)
    expect(isInView(report(), { ...VIEW, show: 'settled' })).toBe(false)
    expect(isInView(report(), { ...VIEW, tab: 'reports', about: 'TASK' })).toBe(
      false,
    )
    expect(isInView(report(), { ...VIEW, tab: 'reports', about: 'USER' })).toBe(
      true,
    )
    expect(
      isInView(feedback(), { ...VIEW, tab: 'feedback', category: 'RATING' }),
    ).toBe(false)
  })

  it('goes by one way of settling when a link asks for it', () => {
    const settled = { ...VIEW, tab: 'reports', show: 'settled' } as const
    const dismissed = report({ status: 'DISMISSED' })
    expect(isInView(dismissed, settled)).toBe(true)
    expect(isInView(dismissed, { ...settled, status: 'ACTIONED' })).toBe(false)
    expect(isInView(dismissed, { ...settled, status: 'DISMISSED' })).toBe(true)
  })
})

describe('viewWith', () => {
  it('opens an item where it stands now', () => {
    const settled = { ...VIEW, show: 'settled' } as const
    expect(viewWith(report(), settled)).toEqual({ ...VIEW, open: 'reports:r1' })
  })

  it('keeps the tab and the filter when they let it through', () => {
    const view = { ...VIEW, tab: 'reports', about: 'USER' } as const
    expect(viewWith(report(), view)).toEqual({ ...view, open: 'reports:r1' })
  })

  it('lets go of what would hide it', () => {
    const view = { ...VIEW, tab: 'reports', about: 'TASK' } as const
    expect(viewWith(report(), view)).toEqual({
      ...VIEW,
      tab: 'reports',
      open: 'reports:r1',
    })
    expect(viewWith(feedback(), view)).toEqual({ ...VIEW, open: 'feedback:f1' })
  })
})

describe('going from one item to another', () => {
  const keys = ['a', 'b', 'c']

  it('opens the next once one has gone, else the one before', () => {
    expect(neighbour(keys, 'a')).toBe('b')
    expect(neighbour(keys, 'c')).toBe('b')
    expect(neighbour(['a'], 'a')).toBeNull()
    expect(neighbour(keys, 'z')).toBe('a')
    expect(neighbour([], 'z')).toBeNull()
  })

  it('steps, and stops at the ends', () => {
    expect(stepFrom(keys, 'a', 1)).toBe('b')
    expect(stepFrom(keys, 'b', -1)).toBe('a')
    expect(stepFrom(keys, 'c', 1)).toBeNull()
    expect(stepFrom(keys, 'a', -1)).toBeNull()
    expect(stepFrom(keys, null, 1)).toBe('a')
    expect(stepFrom(keys, null, -1)).toBeNull()
  })
})

describe('mergeSettled', () => {
  const row = (id: string) => report({ id, status: 'ACTIONED' })

  it('puts the newest first', () => {
    const merged = mergeSettled([
      { items: [row('09'), row('05')], nextCursor: null },
      { items: [row('07'), row('01')], nextCursor: null },
    ])
    expect(merged.map((item) => item.row.id)).toEqual(['09', '07', '05', '01'])
  })

  it('holds back rows until nothing can come in between them', () => {
    const merged = mergeSettled([
      // This one goes on: rows between 05 and 01 may still come.
      { items: [row('09'), row('05')], nextCursor: '05' },
      { items: [row('07'), row('01')], nextCursor: null },
    ])
    expect(merged.map((item) => item.row.id)).toEqual(['09', '07', '05'])
  })
})
