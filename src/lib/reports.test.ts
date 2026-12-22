import { describe, expect, it } from 'vitest'

import {
  isReportSettled,
  parseReportListFilters,
  parseReportStatusFilter,
  parseReportTargetTypeFilter,
  REPORT_STATUSES,
  REPORT_TARGET_TYPES,
  reportFilterKey,
  reportReasonLabel,
  reporterHref,
  reporterLabel,
  reportsPath,
  reportStatusLabel,
  reportTargetHref,
  reportTypeLabel,
  sortReports,
  sortReportsOpenFirst,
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
      'User',
      'Review',
      'Message',
    ])
    expect(reportReasonLabel('ILLEGAL_OR_PROHIBITED')).toBe(
      'Illegal or not allowed',
    )
    expect(reportReasonLabel('OTHER')).toBe('Something else')
  })

  it('offers Reopen only once a person has decided', () => {
    expect(REPORT_STATUSES.filter(isReportSettled)).toEqual([
      'ACTIONED',
      'DISMISSED',
    ])
  })
})

describe('reportFilterKey', () => {
  it('ignores what the filter bar does not own: the page and the sort', () => {
    expect(
      reportFilterKey(
        parseReportListFilters(
          new URLSearchParams(
            'status=OPEN&targetType=USER&after=r9&first=50&sort=type&dir=asc',
          ),
        ),
      ),
    ).toBe('/reports?status=OPEN&targetType=USER')
  })
})

describe('parseReportStatusFilter', () => {
  it('defaults to all statuses', () => {
    expect(parseReportStatusFilter(null)).toBe('ALL')
    expect(parseReportStatusFilter('nope')).toBe('ALL')
  })

  it('accepts known statuses', () => {
    expect(parseReportStatusFilter('OPEN')).toBe('OPEN')
    expect(parseReportStatusFilter('DISMISSED')).toBe('DISMISSED')
  })
})

describe('parseReportTargetTypeFilter', () => {
  // FE-674: a report about a worker, user, review or message is never hidden.
  it('defaults to every type', () => {
    expect(parseReportTargetTypeFilter(null)).toBe('ALL')
    expect(parseReportTargetTypeFilter('nope')).toBe('ALL')
  })

  it('accepts all types, including review and message', () => {
    expect(parseReportTargetTypeFilter('ALL')).toBe('ALL')
    expect(parseReportTargetTypeFilter('TASK')).toBe('TASK')
    expect(parseReportTargetTypeFilter('WORKER')).toBe('WORKER')
    expect(parseReportTargetTypeFilter('USER')).toBe('USER')
    expect(parseReportTargetTypeFilter('REVIEW')).toBe('REVIEW')
    expect(parseReportTargetTypeFilter('MESSAGE')).toBe('MESSAGE')
  })
})

describe('toAdminReportsVariables', () => {
  it('asks for every status and type on the default inbox', () => {
    const { status, targetType } = parseReportListFilters(new URLSearchParams())
    expect(toAdminReportsVariables({ status, targetType })).toEqual({
      first: 100,
    })
  })

  // The dashboard counts open reports of every type, then links here.
  it("asks for every type on the dashboard's open reports link", () => {
    const { status, targetType } = parseReportListFilters(
      new URLSearchParams('status=OPEN'),
    )
    expect(toAdminReportsVariables({ status, targetType })).toEqual({
      first: 100,
      status: 'OPEN',
    })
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

describe('sortReportsOpenFirst', () => {
  it('keeps OPEN reports first then newest within a status', () => {
    const rows = sortReportsOpenFirst([
      report({
        id: 'old-open',
        status: 'OPEN',
        createdAt: '2026-09-01T00:00:00.000Z',
      }),
      report({
        id: 'new-reviewed',
        status: 'REVIEWED',
        createdAt: '2026-09-14T00:00:00.000Z',
      }),
      report({
        id: 'new-open',
        status: 'OPEN',
        createdAt: '2026-09-13T00:00:00.000Z',
      }),
      report({
        id: 'dismissed',
        status: 'DISMISSED',
        createdAt: '2026-09-12T00:00:00.000Z',
      }),
    ])
    expect(rows.map((row) => row.id)).toEqual([
      'new-open',
      'old-open',
      'new-reviewed',
      'dismissed',
    ])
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
    expect(reporterHref(report({ id: '3', reporterUserId: 'u4' }))).toBe(
      '/users/u4',
    )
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
})

describe('reportsPath', () => {
  it('leaves out every type and every status, the defaults', () => {
    expect(reportsPath({})).toBe('/reports')
    expect(reportsPath({ status: 'ALL', targetType: 'ALL' })).toBe('/reports')
    expect(reportsPath({ status: 'OPEN', targetType: 'ALL' })).toBe(
      '/reports?status=OPEN',
    )
    expect(reportsPath({ targetType: 'TASK' })).toBe('/reports?targetType=TASK')
    expect(reportsPath({ status: 'OPEN', after: 'c2' })).toBe(
      '/reports?status=OPEN&after=c2',
    )
  })
})

describe('a link to one type', () => {
  it.each(['TASK', 'WORKER', 'USER', 'REVIEW', 'MESSAGE', 'ALL'] as const)(
    'comes back as %s',
    (targetType) => {
      const query = reportsPath({ targetType }).split('?')[1] ?? ''
      expect(parseReportListFilters(new URLSearchParams(query)).targetType).toBe(
        targetType,
      )
    },
  )

  it('still reads an older link that names every type', () => {
    expect(
      parseReportListFilters(new URLSearchParams('targetType=ALL')).targetType,
    ).toBe('ALL')
  })
})

describe('sortReports', () => {
  it('sorts the fetched page by column', () => {
    const rows = [
      report({ id: '1', reason: 'SPAM' }),
      report({ id: '2', reason: 'HARASSMENT' }),
    ]
    expect(
      sortReports(
        rows,
        parseReportListFilters(new URLSearchParams('sort=reason&dir=asc')),
      ).map((row) => row.id),
    ).toEqual(['2', '1'])
  })
})
