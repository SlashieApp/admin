import type { DocumentNode } from 'graphql'

import { AdminFeedbacks, AdminReports, AdminUsers } from '@/graphql/operations'
import { feedbackFromApi } from '@/lib/feedback'
import {
  itemKey,
  type FeedbackItem,
  type InboxItem,
  type ReportItem,
} from '@/lib/inbox'
import type { WaitingKind } from '@/lib/waiting'
import type {
  AdminFeedbacksQuery,
  AdminReportsQuery,
  AdminUsersQuery,
} from '@codegen/schema'

/** The most rows the API gives at once. */
const PAGE_SIZE = 100

/** Pages read of one kind. Whoever shows them says so when there are more. */
const MAX_PAGES = 10

/** Asks the API. The browser does it in one way, and this panel's server in another. */
export type AskApi = <T>(
  query: DocumentNode,
  variables: Record<string, unknown>,
) => Promise<T>

type Page = { items: InboxItem[]; nextCursor?: string | null }

/** Everything of one kind that is not settled. */
export type Pile = {
  items: InboxItem[]
  /** There are more than were read. */
  isCut: boolean
}

type ReadPage = (ask: AskApi, after?: string) => Promise<Page>

/** Who sent a report or a message waits until it is settled, so seen ones count too. */
const LISTS: Record<WaitingKind, readonly ReadPage[]> = {
  reports: [reports('OPEN'), reports('REVIEWED')],
  checks: [checks],
  feedback: [feedback('OPEN'), feedback('REVIEWED')],
}

/** Reads the lists of one kind to their end, or as far as is sensible. */
export async function readPile(kind: WaitingKind, ask: AskApi): Promise<Pile> {
  const piles = await Promise.all(
    LISTS[kind].map((read) => readAll((after) => read(ask, after))),
  )
  // One that was marked as seen between the two reads is in both. Once is right.
  const items = new Map(
    piles.flatMap((pile) => pile.items).map((item) => [itemKey(item), item]),
  )
  return {
    items: [...items.values()],
    isCut: piles.some((pile) => pile.isCut),
  }
}

async function readAll(read: (after?: string) => Promise<Page>): Promise<Pile> {
  const items: InboxItem[] = []
  let after: string | undefined
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const found = await read(after)
    items.push(...found.items)
    if (!found.nextCursor) return { items, isCut: false }
    after = found.nextCursor
  }
  return { items, isCut: true }
}

function reports(status: 'OPEN' | 'REVIEWED'): ReadPage {
  return async (ask, after) => {
    const { adminReports } = await ask<AdminReportsQuery>(AdminReports, {
      status,
      first: PAGE_SIZE,
      after,
    })
    return { ...adminReports, items: adminReports.items.map(reportItem) }
  }
}

function feedback(status: 'OPEN' | 'REVIEWED'): ReadPage {
  return async (ask, after) => {
    const { adminFeedbacks } = await ask<AdminFeedbacksQuery>(AdminFeedbacks, {
      status,
      first: PAGE_SIZE,
      after,
    })
    return {
      ...adminFeedbacks,
      items: adminFeedbacks.items.map((row) => feedbackItem(feedbackFromApi(row))),
    }
  }
}

async function checks(ask: AskApi, after?: string): Promise<Page> {
  const { adminUsers } = await ask<AdminUsersQuery>(AdminUsers, {
    rightToWorkWaiting: true,
    first: PAGE_SIZE,
    after,
  })
  return {
    ...adminUsers,
    items: adminUsers.items.map((row) => ({ kind: 'checks', row })),
  }
}

export function reportItem(row: ReportItem['row']): ReportItem {
  return { kind: 'reports', row }
}

export function feedbackItem(row: FeedbackItem['row']): FeedbackItem {
  return { kind: 'feedback', row }
}
