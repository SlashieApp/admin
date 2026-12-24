import { describe, expect, it } from 'vitest'

import { itemKey, type InboxItem } from './inbox'
import { needsYou, type ReadKind } from './needsYou'

/** Wednesday. A report is due after 1 working day, a check after 2, feedback after 10. */
const TODAY = '2026-12-23'

const report = (id: string, createdAt: string, status = 'OPEN') =>
  ({
    kind: 'reports',
    row: { id, createdAt, status, targetType: 'TASK' },
  }) as unknown as InboxItem

/** The first check has the day it came in. The API gives none for a renewal. */
const check = (id: string, submittedAt: string | null) =>
  ({
    kind: 'checks',
    row: {
      id,
      worker: {
        verification: {
          rightToWork: {
            status: submittedAt ? 'PENDING' : 'VERIFIED',
            pendingMethod: 'SHARE_CODE',
            submittedAt,
          },
        },
      },
    },
  }) as unknown as InboxItem

const feedback = (id: string, createdAt: string, status = 'OPEN') =>
  ({
    kind: 'feedback',
    row: { id, createdAt, status, message: 'Hi' },
  }) as unknown as InboxItem

const read = (
  kind: ReadKind['kind'],
  items: InboxItem[],
  isCut = false,
): ReadKind => ({ kind, data: { items, isCut }, error: null })

const failed = (kind: ReadKind['kind']): ReadKind => ({
  kind,
  data: null,
  error: 'The database is busy',
})

describe('needsYou', () => {
  it('puts what is due first before what is newest', () => {
    const { waiting } = needsYou(
      [
        read('reports', [
          report('new', '2026-12-23T09:00:00Z'),
          report('old', '2026-12-21T09:00:00Z'),
        ]),
        read('checks', [check('c1', '2026-12-21T09:00:00Z')]),
        read('feedback', [feedback('f1', '2026-12-10T09:00:00Z')]),
      ],
      TODAY,
    )
    expect(waiting.map(({ item, dueWords }) => [itemKey(item), dueWords])).toEqual([
      ['reports:old', 'Overdue'],
      ['checks:c1', 'Due today'],
      ['reports:new', 'Due tomorrow'],
      ['feedback:f1', 'Due tomorrow'],
    ])
  })

  it('says of a renewal that nobody knows when it is due', () => {
    const { waiting } = needsYou([read('checks', [check('c1', null)])], TODAY)
    expect(waiting.map((entry) => entry.dueWords)).toEqual(['Date not known'])
  })

  it('keeps what someone has seen apart, and does not count it', () => {
    const { kinds, waiting, seen } = needsYou(
      [
        read('reports', [
          report('r1', '2026-12-22T09:00:00Z'),
          report('r2', '2026-12-22T09:00:00Z', 'REVIEWED'),
        ]),
        read('feedback', [feedback('f1', '2026-12-22T09:00:00Z', 'REVIEWED')]),
      ],
      TODAY,
    )
    expect(waiting.map((entry) => entry.key)).toEqual(['reports:r1'])
    expect(seen.map((entry) => entry.key)).toEqual(['reports:r2', 'feedback:f1'])
    expect(kinds).toEqual([
      { kind: 'reports', count: 1, hasMore: false },
      { kind: 'feedback', count: 0, hasMore: false },
    ])
  })

  it('never says 0 of what could not be loaded', () => {
    const { kinds, counts, problem } = needsYou(
      [read('reports', []), failed('checks'), read('feedback', [])],
      TODAY,
    )
    expect(kinds.map(({ count }) => count)).toEqual([0, null, 0])
    expect(counts).toEqual({ reports: 0, feedback: 0 })
    expect(problem).toBe(
      'Right to work checks could not be loaded, so this list is not complete. The database is busy',
    )
  })

  it('names what is missing, and says so when that is everything', () => {
    const problem = (read: ReadKind[]) => needsYou(read, TODAY).problem
    expect(problem([read('reports', []), read('checks', [])])).toBeNull()
    expect(
      problem([read('reports', []), failed('checks'), failed('feedback')]),
    ).toBe(
      'Right to work checks and feedback could not be loaded, so this list is not complete. The database is busy',
    )
    expect(
      problem([failed('reports'), failed('checks'), failed('feedback')]),
    ).toBe(
      'The inbox could not be loaded, so this page does not show what is waiting. The database is busy',
    )
  })

  it('does not hold a count that is not whole against the one in the menu', () => {
    const { kinds, counts } = needsYou(
      [read('reports', [report('r1', '2026-12-22T09:00:00Z')], true)],
      TODAY,
    )
    expect(kinds).toEqual([{ kind: 'reports', count: 1, hasMore: true }])
    expect(counts).toEqual({})
  })
})
