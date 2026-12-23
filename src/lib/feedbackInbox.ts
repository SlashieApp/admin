import {
  AdminFeedbackDraftReply,
  AdminFeedbackSummary,
  AdminFeedbacks,
  AdminUpdateFeedbackStatus,
} from '@/graphql/operations'
import { apolloClient } from '@/lib/apollo'
import {
  FEEDBACK_PAGE_SIZE,
  feedbackFromApi,
  toAdminFeedbacksVariables,
  type AdminFeedbacksVariables,
  type FeedbackCategoryFilter,
  type FeedbackDraftReply,
  type FeedbackPage,
  type FeedbackRow,
  type FeedbackStatus,
  type FeedbackStatusFilter,
  type FeedbackSummary,
} from '@/lib/feedback'
import { openFirstPage } from '@/lib/openFirst'
import type {
  AdminFeedbackDraftReplyQuery,
  AdminFeedbackSummaryQuery,
  AdminFeedbacksQuery,
  AdminUpdateFeedbackStatusMutation,
} from '@codegen/schema'

async function readFeedbacks(
  variables: AdminFeedbacksVariables,
): Promise<FeedbackPage> {
  const result = await apolloClient.query<AdminFeedbacksQuery>({
    query: AdminFeedbacks,
    variables,
    fetchPolicy: 'network-only',
  })
  const page = result.data?.adminFeedbacks
  return {
    items: (page?.items ?? []).map(feedbackFromApi),
    nextCursor: page?.nextCursor,
  }
}

export async function listAdminFeedbacks({
  status,
  category,
  after,
  first = FEEDBACK_PAGE_SIZE,
}: {
  status: FeedbackStatusFilter
  category: FeedbackCategoryFilter
  after?: string | null
  first?: number
}): Promise<FeedbackPage> {
  return openFirstPage<FeedbackRow, FeedbackStatusFilter>(
    (page) => readFeedbacks(toAdminFeedbacksVariables({ ...page, category })),
    { status, after, first },
  )
}

/** One message by its id, wherever it is in the list. Null when there is none. */
export async function loadAdminFeedback(
  id: string,
): Promise<FeedbackRow | null> {
  const page = await readFeedbacks({ id, first: 1 })
  return page.items[0] ?? null
}

export async function loadFeedbackSummary(): Promise<FeedbackSummary | null> {
  const result = await apolloClient.query<AdminFeedbackSummaryQuery>({
    query: AdminFeedbackSummary,
    fetchPolicy: 'network-only',
  })
  return result.data?.adminFeedbackSummary ?? null
}

export async function updateAdminFeedbackStatus(
  id: string,
  status: FeedbackStatus,
): Promise<FeedbackRow> {
  const result = await apolloClient.mutate<AdminUpdateFeedbackStatusMutation>({
    mutation: AdminUpdateFeedbackStatus,
    variables: { id, status },
  })
  const updated = result.data?.adminUpdateFeedbackStatus
  if (!updated) throw new Error('The API did not send the message back.')
  return feedbackFromApi(updated)
}

export async function loadFeedbackDraftReply(
  id: string,
): Promise<FeedbackDraftReply> {
  const result = await apolloClient.query<AdminFeedbackDraftReplyQuery>({
    query: AdminFeedbackDraftReply,
    variables: { id },
    fetchPolicy: 'network-only',
  })
  const draft = result.data?.adminFeedbackDraftReply
  if (!draft) throw new Error('The API sent no draft.')
  return draft
}
