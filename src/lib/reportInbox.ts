import { AdminReports, AdminUpdateReportStatus } from '@/graphql/operations'
import { apolloClient } from '@/lib/apollo'
import { openFirstPage } from '@/lib/openFirst'
import {
  REPORT_PAGE_SIZE,
  toAdminReportsVariables,
  type ReportPage,
  type ReportRow,
  type ReportStatus,
  type ReportStatusFilter,
  type ReportTargetTypeFilter,
} from '@/lib/reports'
import type {
  AdminReportsQuery,
  AdminUpdateReportStatusMutation,
} from '@codegen/schema'

export async function listAdminReports({
  status,
  targetType,
  after,
  first = REPORT_PAGE_SIZE,
}: {
  status: ReportStatusFilter
  targetType: ReportTargetTypeFilter
  after?: string | null
  first?: number
}): Promise<ReportPage> {
  return openFirstPage<ReportRow, ReportStatusFilter>(
    async (page) => {
      const result = await apolloClient.query<AdminReportsQuery>({
        query: AdminReports,
        variables: toAdminReportsVariables({ ...page, targetType }),
        fetchPolicy: 'network-only',
      })
      return result.data?.adminReports ?? { items: [] }
    },
    { status, after, first },
  )
}

export async function updateAdminReportStatus(
  id: string,
  status: ReportStatus,
): Promise<ReportRow> {
  const result = await apolloClient.mutate<AdminUpdateReportStatusMutation>({
    mutation: AdminUpdateReportStatus,
    variables: { id, status },
  })
  const updated = result.data?.adminUpdateReportStatus
  if (!updated) throw new Error('The API did not send the report back.')
  return updated
}
