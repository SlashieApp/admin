import type { AdminWaitingQuery } from '@codegen/schema'

import { displayName, formatAgo } from '@/lib/dossier'
import {
  categoryLabel,
  feedbackFromApi,
  feedbackPath,
  feedbackPreview,
  submitterLabel,
} from '@/lib/feedback'
import {
  reportReasonLabel,
  reportsPath,
  reportTypeLabel,
  taskTitle,
} from '@/lib/reports'
import { RIGHT_TO_WORK_WAITING_PATH } from '@/lib/userList'

/** What waits for a person at Slashie: reports, right to work checks, feedback. */
export type WaitingKind = 'reports' | 'checks' | 'feedback'

export type WaitingCounts = Record<WaitingKind, number>

/** The list with only what is waiting. */
export const WAITING_PATHS: Record<WaitingKind, string> = {
  reports: reportsPath({ status: 'OPEN' }),
  checks: RIGHT_TO_WORK_WAITING_PATH,
  feedback: feedbackPath({ status: 'OPEN' }),
}

const WAITING_WORDS: Record<WaitingKind, [one: string, many: string]> = {
  reports: ['open report', 'open reports'],
  checks: ['worker waiting for a check', 'workers waiting for a check'],
  feedback: ['open feedback message', 'open feedback messages'],
}

/** The words after the number. */
export function waitingWords(kind: WaitingKind, count: number): string {
  const [one, many] = WAITING_WORDS[kind]
  return count === 1 ? one : many
}

/** "1 open report", "3 workers waiting for a check", "No open reports". */
export function waitingPhrase(kind: WaitingKind, count: number): string {
  return `${count === 0 ? 'No' : count} ${waitingWords(kind, count)}`
}

export function waitingTotal(counts: WaitingCounts | null): number {
  if (!counts) return 0
  return counts.reports + counts.checks + counts.feedback
}

export function sameCounts(a: WaitingCounts, b: WaitingCounts): boolean {
  return (
    a.reports === b.reports &&
    a.checks === b.checks &&
    a.feedback === b.feedback
  )
}

/** The number in a small badge. The whole number is read out beside it. */
export function badgeText(count: number): string {
  return count > 99 ? '99+' : String(count)
}

export function toWaitingCounts(source: {
  adminOpsSummary: { openReports: number; rightToWorkWaiting: number }
  adminFeedbackSummary: { open: number }
}): WaitingCounts {
  return {
    reports: source.adminOpsSummary.openReports,
    checks: source.adminOpsSummary.rightToWorkWaiting,
    feedback: source.adminFeedbackSummary.open,
  }
}

/** How many of each kind the dashboard names. The rest are in the list. */
export const WAITING_SHOWN = 3

export type WaitingItem = {
  id: string
  href: string
  title: string
  detail: string
}

/** The first few of each kind, with where to deal with them. */
export function toWaitingItems(
  source: Pick<
    AdminWaitingQuery,
    'adminReports' | 'adminUsers' | 'adminFeedbacks'
  >,
  now: number = Date.now(),
): Record<WaitingKind, WaitingItem[]> {
  return {
    reports: source.adminReports.items.map((report) => ({
      id: report.id,
      href: WAITING_PATHS.reports,
      title: taskTitle(report),
      detail: details(
        reportReasonLabel(report.reason),
        reportTypeLabel(report.targetType),
        formatAgo(report.createdAt, now),
      ),
    })),
    checks: source.adminUsers.items.map((user) => ({
      id: user.id,
      href: `/users/${user.id}`,
      title: displayName(user),
      detail: user.email,
    })),
    feedback: source.adminFeedbacks.items.map((item) => {
      const row = feedbackFromApi(item)
      return {
        id: row.id,
        href: feedbackPath({ status: 'OPEN', id: row.id }),
        title: feedbackPreview(row.message, 80),
        detail: details(
          submitterLabel(row),
          categoryLabel(row.category),
          formatAgo(row.createdAt, now),
        ),
      }
    }),
  }
}

function details(...parts: string[]): string {
  return parts.filter(Boolean).join(' · ')
}
