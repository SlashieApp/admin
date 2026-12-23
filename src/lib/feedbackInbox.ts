import {
  AdminFeedbackDraftReply,
  AdminFeedbacks,
  AdminUpdateFeedbackStatus,
} from '@/graphql/operations'
import { apolloClient } from '@/lib/apollo'
import {
  feedbackFromApi,
  type AdminFeedbacksVariables,
  type FeedbackDraftReply,
  type FeedbackPage,
  type FeedbackRow,
  type FeedbackStatus,
} from '@/lib/feedback'
import type {
  AdminFeedbackDraftReplyQuery,
  AdminFeedbacksQuery,
  AdminUpdateFeedbackStatusMutation,
} from '@codegen/schema'

/** One page of feedback, newest first. */
export async function readFeedbacks(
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
