import { displayName, inWords, shortDay, type Named } from '@/lib/dossier'
import {
  categoryLabel,
  feedbackPreview,
  feedbackStatusLabel,
  ratingLabel,
  submitterLabel,
  type FeedbackRow,
} from '@/lib/feedback'
import type { InboxShow, InboxView } from '@/lib/inboxAddress'
import {
  reporterLabel,
  reportReasonLabel,
  reportStatusLabel,
  reportTypeLabel,
  taskTitle,
  type ReportRow,
} from '@/lib/reports'
import {
  rightToWorkPanel,
  waitingCheck,
  type RightToWorkView,
} from '@/lib/rightToWork'
import type { WaitingKind } from '@/lib/waiting'
import { addWorkingDays, londonDay, shiftDay } from '@/lib/workingDays'

/**
 * Reports, right to work checks and feedback as one list. What each of them
 * says, when it is due and where it stands in the list is all here. Reading and
 * saving them is in `inboxData`, and what the address holds in `inboxAddress`.
 */
export type InboxItem = ReportItem | CheckItem | FeedbackItem

export type ReportItem = { kind: 'reports'; row: ReportRow }

export type FeedbackItem = { kind: 'feedback'; row: FeedbackRow }

export type CheckItem = {
  kind: 'checks'
  row: CheckRow
  /** Recorded in this visit. The API has no list of the checks that are done. */
  result?: 'passed' | 'failed'
}

/** A worker in the list of those who wait for a check. */
export type CheckRow = Named & {
  id: string
  email: string
  createdAt?: unknown
  worker?: {
    primaryCategory?: string | null
    verification?: { rightToWork: RightToWorkView } | null
  } | null
}

/** Names an item among all three kinds. */
export function itemKey({ kind, row }: InboxItem): string {
  return `${kind}:${row.id}`
}

/** It waits, someone has seen it, or it is settled. */
export function itemShow(item: InboxItem): InboxShow {
  if (item.kind === 'checks') {
    const waits = !item.result && Boolean(rightToWork(item)?.pendingMethod)
    return waits ? 'waiting' : 'settled'
  }
  if (item.row.status === 'OPEN') return 'waiting'
  return item.row.status === 'REVIEWED' ? 'reviewed' : 'settled'
}

/** What came of it: "Resolved", "Passed". */
export function itemState(item: InboxItem): string {
  switch (item.kind) {
    case 'reports':
      return reportStatusLabel(item.row.status)
    case 'feedback':
      return feedbackStatusLabel(item.row.status)
    case 'checks':
      if (item.result) return item.result === 'passed' ? 'Passed' : 'Failed'
      return rightToWorkPanel(rightToWork(item)).label
  }
}

/** What it is about, short enough for a list and for "Resolved: …". */
export function itemTitle(item: InboxItem): string {
  switch (item.kind) {
    case 'reports':
      return feedbackPreview(taskTitle(item.row))
    case 'feedback':
      return feedbackPreview(item.row.message)
    case 'checks':
      return displayName(item.row)
  }
}

/** The kind of item and why it is here: "Person report · Harassment". */
export function itemReason(item: InboxItem): string {
  switch (item.kind) {
    case 'reports': {
      const { targetType, reason } = item.row
      return `${reportTypeLabel(targetType)} report · ${reportReasonLabel(reason)}`
    }
    case 'feedback': {
      const { category, rating } = item.row
      return joined(
        ' · ',
        joined(' ', categoryLabel(category), ratingLabel(rating)),
        submitterLabel(item.row),
      )
    }
    case 'checks':
      return joined(
        ' · ',
        'Right to work',
        waitingCheck(rightToWork(item))?.short,
      )
  }
}

/** Its first words, for the list. Null when the title has them already. */
export function itemWords(item: InboxItem): string | null {
  switch (item.kind) {
    case 'reports': {
      const reporter = reporterLabel(item.row)
      const words = item.row.details?.trim()
      return words
        ? `${reporter}: ${feedbackPreview(words, 240)}`
        : `Sent by ${reporter}`
    }
    case 'feedback':
      return null
    case 'checks': {
      const check = rightToWork(item)
      const waits = waitingCheck(check)
      if (!waits) return null
      const category = inWords(item.row.worker?.primaryCategory)
      const asked = check?.status === 'PENDING' ? waits.asked : waits.askedAgain
      return joined(' ', category && `${category}.`, `${asked}.`)
    }
  }
}

/**
 * When it was sent. Null for a new check of a right that was checked before:
 * the API gives the day of the first check only (BE-186).
 */
export function itemSentAt(item: InboxItem): unknown {
  if (item.kind !== 'checks') return item.row.createdAt
  const check = rightToWork(item)
  return check?.status === 'PENDING' ? check.submittedAt : null
}

/**
 * How many working days each of them may take, decided on 23 Dec 2026. Feedback
 * has the ten days that people are promised when they send it.
 */
export const DUE_AFTER: Record<WaitingKind, number> = {
  reports: 1,
  checks: 2,
  feedback: 10,
}

/** Said under the list. */
export const DUE_RULE =
  'A report is due after 1 working day, a check after 2 and feedback after 10.'

/** The working day it is due on. Null when nobody knows when it was sent. */
export function dueDay(item: InboxItem): string | null {
  const sent = londonDay(itemSentAt(item))
  return sent ? addWorkingDays(sent, DUE_AFTER[item.kind]) : null
}

export function dueWords(due: string, today: string): string {
  if (due < today) return 'Overdue'
  if (due === today) return 'Due today'
  if (due === shiftDay(today, 1)) return 'Due tomorrow'
  return `Due ${shortDay(due, { now: Date.parse(today), timeZone: 'UTC' })}`
}

/** An item in the list, on a certain day. */
export type InboxEntry = {
  key: string
  item: InboxItem
  /** Null once it is settled, and when the day is not known. */
  due: string | null
  /** "Due tomorrow". */
  dueWords: string
  /** Today or before. */
  isDue: boolean
}

export function toEntry(item: InboxItem, today: string): InboxEntry {
  const due = itemShow(item) === 'settled' ? null : dueDay(item)
  return {
    key: itemKey(item),
    item,
    due,
    dueWords: due ? dueWords(due, today) : '',
    isDue: due !== null && due <= today,
  }
}

export type InboxGroup = {
  name: string
  entries: InboxEntry[]
  /** Null when the list goes on. */
  count: number | null
}

/** Reports come first on the same day: they are about people's safety. */
const KIND_ORDER: readonly WaitingKind[] = ['reports', 'checks', 'feedback']

/** In the order to do them: what is due first comes first. */
export function waitingGroups(entries: readonly InboxEntry[]): InboxGroup[] {
  const sorted = byDueDay(entries)
  return [
    // With what is overdue. That says so itself.
    group('Due today', sorted.filter((entry) => entry.isDue)),
    // Not at the end, where nobody would look at it.
    group('Date not known', sorted.filter((entry) => entry.due === null)),
    group('Later', sorted.filter((entry) => entry.due !== null && !entry.isDue)),
  ].filter(({ entries }) => entries.length > 0)
}

export function reviewedGroups(entries: readonly InboxEntry[]): InboxGroup[] {
  return entries.length > 0 ? [group('Reviewed', byDueDay(entries))] : []
}

/** What was settled in this visit is on top, where Undo can still be wanted. */
export function settledGroups(
  now: InboxEntry[],
  before: InboxEntry[],
  goesOn: boolean,
): InboxGroup[] {
  const name = now.length > 0 ? 'Earlier' : 'Settled'
  return [
    group('Just now', now),
    { ...group(name, before), ...(goesOn ? { count: null } : {}) },
  ].filter(({ entries }) => entries.length > 0)
}

function group(name: string, entries: InboxEntry[]): InboxGroup {
  return { name, entries, count: entries.length }
}

function byDueDay(entries: readonly InboxEntry[]): InboxEntry[] {
  return [...entries].sort(
    (a, b) =>
      (a.due ?? '').localeCompare(b.due ?? '') ||
      KIND_ORDER.indexOf(a.item.kind) - KIND_ORDER.indexOf(b.item.kind) ||
      sentTime(a.item) - sentTime(b.item),
  )
}

function sentTime(item: InboxItem): number {
  return Date.parse(String(itemSentAt(item) ?? '')) || 0
}

/** "10 waiting, 2 due today". Empty when nothing waits. */
export function waitingSummary(entries: readonly InboxEntry[]): string {
  if (entries.length === 0) return ''
  const due = entries.filter((entry) => entry.isDue).length
  return joined(
    ', ',
    `${entries.length.toLocaleString('en-GB')} waiting`,
    due > 0 && `${due} due today`,
  )
}

/** Whether the tab and the menu let it through. */
export function isInView(
  item: InboxItem,
  { tab, show, status, about, category }: InboxView,
): boolean {
  if (tab !== 'all' && item.kind !== tab) return false
  if (itemShow(item) !== show) return false
  if (item.kind === 'checks') return true
  if (status && item.row.status !== status) return false
  return item.kind === 'reports'
    ? !about || item.row.targetType === about
    : !category || item.row.category === category
}

/** The same place, but with this item open in the list. What hides it goes. */
export function viewWith(item: InboxItem, view: InboxView): InboxView {
  const next = {
    ...view,
    show: itemShow(item),
    status: null,
    open: itemKey(item),
  }
  if (isInView(item, next)) return next
  const tab = item.kind === view.tab ? view.tab : 'all'
  return { ...next, tab, about: null, category: null }
}

/** What opens once this one has gone from the list: the next, else the one before. */
export function neighbour(keys: readonly string[], key: string): string | null {
  const at = keys.indexOf(key)
  if (at === -1) return keys[0] ?? null
  return keys[at + 1] ?? keys[at - 1] ?? null
}

/** The next one or the one before. Null at the ends of the list. */
export function stepFrom(
  keys: readonly string[],
  key: string | null,
  by: 1 | -1,
): string | null {
  const at = key === null ? -1 : keys.indexOf(key)
  // Nothing open, or something from elsewhere: the list starts at its top.
  if (at === -1) return by === 1 ? (keys[0] ?? null) : null
  return keys[at + by] ?? null
}

export type SettledList = { items: InboxItem[]; nextCursor: string | null }

/**
 * Some lists as one, newest first. A list that goes on is known down to its
 * last row only. Older rows of the others wait until it is read further, so
 * nothing ever comes in between rows that were there before.
 */
export function mergeSettled(lists: readonly SettledList[]): InboxItem[] {
  // An id starts with the time it was made, so ids compare as times do.
  const lastRows = lists.flatMap(({ items, nextCursor }) => {
    const last = items.at(-1)
    return nextCursor && last ? [last.row.id] : []
  })
  const from = lastRows.sort().at(-1) ?? ''
  return lists
    .flatMap(({ items }) => items)
    .filter(({ row }) => row.id >= from)
    .sort((a, b) => (a.row.id < b.row.id ? 1 : -1))
}

function rightToWork({ row }: CheckItem): RightToWorkView | null {
  return row.worker?.verification?.rightToWork ?? null
}

function joined(
  by: string,
  ...parts: (string | false | null | undefined)[]
): string {
  return parts.filter(Boolean).join(by)
}
