import { AdminWorkerCheck } from '@/graphql/operations'
import { apolloClient } from '@/lib/apollo'
import type { FeedbackCategory, FeedbackStatus } from '@/lib/feedback'
import { readFeedbacks, updateAdminFeedbackStatus } from '@/lib/feedbackInbox'
import type {
  FeedbackItem,
  InboxItem,
  ReportItem,
  SettledList,
} from '@/lib/inbox'
import type { InboxView } from '@/lib/inboxAddress'
import {
  feedbackItem,
  readPile,
  reportItem,
  type AskApi,
  type Pile,
} from '@/lib/inboxPile'
import { readReports, updateAdminReportStatus } from '@/lib/reportInbox'
import type { ReportStatus, ReportTargetType } from '@/lib/reports'
import type { WaitingKind } from '@/lib/waiting'
import type { AdminWorkerCheckQuery } from '@codegen/schema'

const SETTLED_PAGE_SIZE = 25

/** The browser's own way to ask the API. */
const ask: AskApi = async <T,>(
  query: Parameters<AskApi>[0],
  variables: Parameters<AskApi>[1],
) => {
  const { data } = await apolloClient.query<T>({
    query,
    variables,
    fetchPolicy: 'network-only',
  })
  if (!data) throw new Error('The API sent nothing back.')
  return data as T
}

/** Everything of one kind that is not settled. */
export function loadPile(kind: WaitingKind): Promise<Pile> {
  return readPile(kind, ask)
}

/** One list of what is settled: one kind, settled in one way. */
export type SettledSource =
  | {
      kind: 'reports'
      status: 'ACTIONED' | 'DISMISSED'
      targetType?: ReportTargetType
    }
  | {
      kind: 'feedback'
      status: 'REPLIED' | 'DISMISSED'
      category?: FeedbackCategory
    }

/** The lists that make up Settled. The API has none for checks. */
export function settledSources({
  tab,
  status,
  about,
  category,
}: Pick<
  InboxView,
  'tab' | 'status' | 'about' | 'category'
>): SettledSource[] {
  const targetType = about ?? undefined
  const sources: SettledSource[] = []
  if (tab === 'all' || tab === 'reports') {
    sources.push(
      { kind: 'reports', status: 'ACTIONED', targetType },
      { kind: 'reports', status: 'DISMISSED', targetType },
    )
  }
  if (tab === 'all' || tab === 'feedback') {
    sources.push(
      { kind: 'feedback', status: 'REPLIED', category: category ?? undefined },
      {
        kind: 'feedback',
        status: 'DISMISSED',
        category: category ?? undefined,
      },
    )
  }
  return sources.filter((source) => !status || source.status === status)
}

export async function readSettled(
  source: SettledSource,
  after?: string,
): Promise<SettledList> {
  const first = SETTLED_PAGE_SIZE
  if (source.kind === 'reports') {
    const { status, targetType } = source
    const page = await readReports({ status, targetType, first, after })
    return {
      items: page.items.map(reportItem),
      nextCursor: page.nextCursor ?? null,
    }
  }
  const { status, category } = source
  const page = await readFeedbacks({ status, category, first, after })
  return {
    items: page.items.map(feedbackItem),
    nextCursor: page.nextCursor ?? null,
  }
}

/** One item by its key, wherever it is. Null when there is none. */
export async function loadItem(key: string): Promise<InboxItem | null> {
  const [kind, id = ''] = key.split(':')
  if (kind === 'reports') {
    const { items } = await readReports({ id, first: 1 })
    return items[0] ? reportItem(items[0]) : null
  }
  if (kind === 'feedback') {
    const { items } = await readFeedbacks({ id, first: 1 })
    return items[0] ? feedbackItem(items[0]) : null
  }
  const row = await loadWorkerCheck(id)
  // Someone who is no worker has no check to do.
  return row?.worker ? { kind: 'checks', row } : null
}

export type WorkerCheck = AdminWorkerCheckQuery['adminUsers']['items'][number]

export async function loadWorkerCheck(id: string): Promise<WorkerCheck | null> {
  const result = await apolloClient.query<AdminWorkerCheckQuery>({
    query: AdminWorkerCheck,
    variables: { id },
    fetchPolicy: 'network-only',
  })
  return result.data?.adminUsers.items[0] ?? null
}

/** A report or a message with the status it has, or is to have. */
export type StatusOf =
  | { kind: 'reports'; id: string; status: ReportStatus }
  | { kind: 'feedback'; id: string; status: FeedbackStatus }

/** The status it has now, for the way back to it. */
export function statusOf(item: ReportItem | FeedbackItem): StatusOf {
  return item.kind === 'reports'
    ? { kind: item.kind, id: item.row.id, status: item.row.status }
    : { kind: item.kind, id: item.row.id, status: item.row.status }
}

/** Saves it. What the API kept comes back, whole. */
export async function saveStatus(
  next: StatusOf,
): Promise<ReportItem | FeedbackItem> {
  return next.kind === 'reports'
    ? reportItem(await updateAdminReportStatus(next.id, next.status))
    : feedbackItem(await updateAdminFeedbackStatus(next.id, next.status))
}
