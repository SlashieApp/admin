import { describe, expect, it } from 'vitest'

import {
  parseReportTargetType,
  REPORT_STATUSES,
  REPORT_TARGET_TYPES,
  reportHeading,
  reportReasonLabel,
  reporterHref,
  reporterLabel,
  reportStatusLabel,
  reportTargetHref,
  reportTypeLabel,
  taskTitle,
  toAdminReportsVariables,
  type ReportRow,
} from './reports'

function report(partial: Partial<ReportRow> & Pick<ReportRow, 'id'>): ReportRow {
  return {
    targetId: 't1',
    targetType: 'TASK',
    reason: 'SPAM',
    status: 'OPEN',
    createdAt: '2026-09-14T12:00:00.000Z',
    reporterUserId: 'u1',
    ...partial,
  }
}

describe('words for a report', () => {
  it('says Resolved for ACTIONED, and plain words for the rest', () => {
    expect(REPORT_STATUSES.map(reportStatusLabel)).toEqual([
      'Open',
      'Reviewed',
      'Resolved',
      'Dismissed',
    ])
    expect(REPORT_TARGET_TYPES.map(reportTypeLabel)).toEqual([
      'Task',
      'Worker',
      'Person',
      'Review',
      'Message',
    ])
    expect(reportReasonLabel('ILLEGAL_OR_PROHIBITED')).toBe(
      'Illegal or not allowed',
    )
    expect(reportReasonLabel('OTHER')).toBe('Something else')
  })
})

describe('parseReportTargetType', () => {
  // FE-674: a report about a worker, user, review or message is never hidden.
  it('is every type unless a link asks for one', () => {
    expect(parseReportTargetType(null)).toBeNull()
    expect(parseReportTargetType('ALL')).toBeNull()
    expect(parseReportTargetType('nope')).toBeNull()
    expect(REPORT_TARGET_TYPES.map(parseReportTargetType)).toEqual(
      REPORT_TARGET_TYPES,
    )
  })
})

describe('toAdminReportsVariables', () => {
  it('asks for every status and type unless one is chosen', () => {
    expect(
      toAdminReportsVariables({ status: 'ALL', targetType: 'ALL' }),
    ).toEqual({ first: 100 })
    expect(
      toAdminReportsVariables({ status: 'OPEN', targetType: 'ALL' }),
    ).toEqual({ first: 100, status: 'OPEN' })
  })

  it('sends one type when it is chosen', () => {
    expect(
      toAdminReportsVariables({ status: 'ALL', targetType: 'TASK' }),
    ).toEqual({ first: 100, targetType: 'TASK' })
  })

  it('passes status and after when paging a filtered view', () => {
    expect(
      toAdminReportsVariables({
        status: 'OPEN',
        targetType: 'ALL',
        after: 'cursor-1',
        first: 50,
      }),
    ).toEqual({ first: 50, status: 'OPEN', after: 'cursor-1' })
  })
})

describe('report links and labels', () => {
  it('links tasks and users inside the admin panel', () => {
    expect(
      reportTargetHref(report({ id: '1', targetType: 'TASK', targetId: 'abc' })),
    ).toBe('/tasks/abc')
    expect(
      reportTargetHref(report({ id: '2', targetType: 'USER', targetId: 'u9' })),
    ).toBe('/users/u9')
    expect(
      reportTargetHref(report({ id: '3', targetType: 'WORKER', targetId: 'w1' })),
    ).toBeNull()
    expect(
      reportTargetHref(report({ id: '4', targetType: 'MESSAGE', targetId: 'm1' })),
    ).toBeNull()
  })

  it('prefers reporter name then email then id', () => {
    expect(
      reporterLabel(
        report({
          id: '1',
          reporter: { id: 'u2', email: 'ops@x.com', profile: { name: 'Pat' } },
        }),
      ),
    ).toBe('Pat')
    expect(
      reporterLabel(
        report({
          id: '2',
          reporterUserId: 'u3',
          reporter: { id: 'u3', email: 'sam@x.com' },
        }),
      ),
    ).toBe('sam@x.com')
    expect(
      reporterLabel(
        report({
          id: '4',
          reporterUserId: 'u5',
          reporterEmail: 'lee@x.com',
        }),
      ),
    ).toBe('lee@x.com')
    expect(reporterLabel(report({ id: '3', reporterUserId: 'u4' }))).toBe('u4')
  })

  it('links to the reporter only while they have an account', () => {
    expect(
      reporterHref(
        report({ id: '1', reporter: { id: 'u2', email: 'ops@x.com' } }),
      ),
    ).toBe('/users/u2')
    expect(reporterHref(report({ id: '2', reporterUserId: 'u4' }))).toBeNull()
  })

  it('uses targetLabel when present', () => {
    expect(
      taskTitle(
        report({ id: '1', targetType: 'TASK', targetLabel: 'Leaky tap' }),
      ),
    ).toBe('Leaky tap')
    expect(taskTitle(report({ id: '2', targetId: 'zzz' }))).toBe('Task zzz')
    expect(
      taskTitle(
        report({ id: '3', targetType: 'MESSAGE', targetLabel: 'send me cash' }),
      ),
    ).toBe('send me cash')
  })

  it('counts one star as one', () => {
    const review = (targetLabel: string) =>
      taskTitle(report({ id: '1', targetType: 'REVIEW', targetLabel }))
    expect(review('Review (1 stars)')).toBe('Review (1 star)')
    expect(review('Review (4 stars)')).toBe('Review (4 stars)')
  })
})

describe('reportHeading', () => {
  const heading = (
    targetType: ReportRow['targetType'],
    targetLabel: string | null = null,
  ) => reportHeading(report({ id: '1', targetType, targetLabel }))

  it('says what the report is about, by name', () => {
    expect(heading('TASK', 'Leaky tap')).toBe('Report about the task “Leaky tap”')
    expect(heading('WORKER', 'Pat Lee')).toBe('Report about the worker Pat Lee')
    expect(heading('USER', 'Pat Lee')).toBe('Report about Pat Lee')
  })

  it('does without a name when there is none, or it is what someone wrote', () => {
    expect(heading('TASK')).toBe('Report about a task')
    expect(heading('WORKER', ' ')).toBe('Report about a worker')
    expect(heading('USER')).toBe('Report about a person')
    expect(heading('REVIEW', 'Review (1 stars)')).toBe('Report about a review')
    expect(heading('MESSAGE', 'send me cash')).toBe('Report about a message')
  })
})
