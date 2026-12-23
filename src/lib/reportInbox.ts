import {
  AdminHideReview,
  AdminReportedPerson,
  AdminReports,
  AdminReview,
  AdminReviewPeople,
  AdminShowReview,
  AdminTasks,
  AdminUpdateReportStatus,
} from '@/graphql/operations'
import { apolloClient } from '@/lib/apollo'
import {
  REPORT_PAGE_SIZE,
  type AdminReportsVariables,
  type ReportPage,
  type ReportRow,
  type ReportStatus,
} from '@/lib/reports'
import type {
  AdminHideReviewMutation,
  AdminReportedPersonQuery,
  AdminReportsQuery,
  AdminReviewPeopleQuery,
  AdminReviewQuery,
  AdminShowReviewMutation,
  AdminTasksQuery,
  AdminUpdateReportStatusMutation,
} from '@codegen/schema'

/** One page of reports, newest first. */
export async function readReports(
  variables: AdminReportsVariables,
): Promise<ReportPage> {
  const result = await apolloClient.query<AdminReportsQuery>({
    query: AdminReports,
    variables,
    fetchPolicy: 'network-only',
  })
  return result.data?.adminReports ?? { items: [] }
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

/** Who a report is about. A worker is found by the id of their profile. */
export type ReportedPerson =
  AdminReportedPersonQuery['adminUsers']['items'][number]

export async function loadReportedUser(
  id: string,
): Promise<ReportedPerson | null> {
  const people = await readPeople({ id })
  return people[0] ?? null
}

export async function loadReportedWorker(
  workerId: string,
): Promise<ReportedPerson | null> {
  // The search also reads names and emails, so only the id itself counts.
  const people = await readPeople({ search: workerId })
  return people.find((person) => person.worker?.id === workerId) ?? null
}

async function readPeople(
  variables: { id: string } | { search: string },
): Promise<ReportedPerson[]> {
  const result = await apolloClient.query<AdminReportedPersonQuery>({
    query: AdminReportedPerson,
    variables,
    fetchPolicy: 'network-only',
  })
  return result.data?.adminUsers.items ?? []
}

export type ReportedTask = AdminTasksQuery['adminTasks']['items'][number]

export async function loadReportedTask(
  id: string,
): Promise<ReportedTask | null> {
  const result = await apolloClient.query<AdminTasksQuery>({
    query: AdminTasks,
    variables: { filter: { id }, first: 1 },
    fetchPolicy: 'network-only',
  })
  return result.data?.adminTasks.items[0] ?? null
}

type Review = AdminReviewQuery['adminReview']['review']

export type ReportedReview = {
  review: Review
  /** Null while everyone can see it. */
  hiddenBy: AdminReviewQuery['adminReview']['hiddenBy']
  /** Null when the account is gone. */
  author: ReviewPerson | null
  subject: ReviewPerson | null
}

type ReviewPerson = AdminReviewPeopleQuery['author']['items'][number]

export async function loadReportedReview(
  id: string,
): Promise<ReportedReview | null> {
  const found = await apolloClient.query<AdminReviewQuery>({
    query: AdminReview,
    variables: { id },
    fetchPolicy: 'network-only',
  })
  const answer = found.data?.adminReview
  if (!answer) return null
  const { review, hiddenBy } = answer
  const people = await apolloClient.query<AdminReviewPeopleQuery>({
    query: AdminReviewPeople,
    variables: { author: review.authorUserId, subject: review.subjectUserId },
    fetchPolicy: 'network-only',
  })
  return {
    review,
    hiddenBy,
    author: people.data?.author.items[0] ?? null,
    subject: people.data?.subject.items[0] ?? null,
  }
}

/** Hides a review from everyone, or shows it again (BE-184). */
export async function setReviewHidden(
  id: string,
  hidden: boolean,
): Promise<Review> {
  const result = hidden
    ? await apolloClient.mutate<AdminHideReviewMutation>({
        mutation: AdminHideReview,
        variables: { id },
      })
    : await apolloClient.mutate<AdminShowReviewMutation>({
        mutation: AdminShowReview,
        variables: { id },
      })
  const data = result.data as
    | (Partial<AdminHideReviewMutation> & Partial<AdminShowReviewMutation>)
    | null
    | undefined
  const review = data?.adminHideReview ?? data?.adminShowReview
  if (!review) throw new Error('The API did not send the review back.')
  return review
}

/**
 * How many other reports there are about what this one is about. A task and a
 * review are counted among the reports about the person behind them, as the API
 * can only be asked about a person.
 */
export async function countOtherReports(
  report: Pick<ReportRow, 'id' | 'targetId' | 'targetType'>,
  personId: string,
): Promise<{ count: number; isCut: boolean }> {
  const page = await readReports({ about: personId, first: REPORT_PAGE_SIZE })
  const isAboutPerson =
    report.targetType === 'USER' || report.targetType === 'WORKER'
  const others = page.items.filter(
    (other) =>
      other.id !== report.id &&
      (isAboutPerson || other.targetId === report.targetId),
  )
  return { count: others.length, isCut: Boolean(page.nextCursor) }
}
