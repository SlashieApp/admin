import { feedbackPreview } from './feedback'

export type ReportReason =
  | 'SPAM'
  | 'HARASSMENT'
  | 'ILLEGAL_OR_PROHIBITED'
  | 'SCAM'
  | 'OTHER'

export type ReportStatus = 'OPEN' | 'REVIEWED' | 'ACTIONED' | 'DISMISSED'
export type ReportTargetType = 'TASK' | 'WORKER' | 'USER' | 'REVIEW' | 'MESSAGE'

export const REPORT_PAGE_SIZE = 100

export const REPORT_STATUSES: ReportStatus[] = [
  'OPEN',
  'REVIEWED',
  'ACTIONED',
  'DISMISSED',
]

export const REPORT_TARGET_TYPES: ReportTargetType[] = [
  'TASK',
  'WORKER',
  'USER',
  'REVIEW',
  'MESSAGE',
]

const REPORT_STATUS_LABELS: Record<ReportStatus, string> = {
  OPEN: 'Open',
  REVIEWED: 'Reviewed',
  ACTIONED: 'Resolved',
  DISMISSED: 'Dismissed',
}

const REPORT_TYPE_LABELS: Record<ReportTargetType, string> = {
  TASK: 'Task',
  WORKER: 'Worker',
  USER: 'Person',
  REVIEW: 'Review',
  MESSAGE: 'Message',
}

const REPORT_REASON_LABELS: Record<ReportReason, string> = {
  SPAM: 'Spam',
  HARASSMENT: 'Harassment',
  ILLEGAL_OR_PROHIBITED: 'Illegal or not allowed',
  SCAM: 'Scam',
  OTHER: 'Something else',
}

export function reportStatusLabel(status: ReportStatus): string {
  return REPORT_STATUS_LABELS[status]
}

export function reportTypeLabel(type: ReportTargetType): string {
  return REPORT_TYPE_LABELS[type]
}

export function reportReasonLabel(reason: ReportReason): string {
  return REPORT_REASON_LABELS[reason]
}

export type ReportStatusFilter = ReportStatus | 'ALL'
export type ReportTargetTypeFilter = ReportTargetType | 'ALL'

export type ReportRow = {
  id: string
  targetId: string
  targetType: ReportTargetType
  reason: ReportReason
  details?: string | null
  status: ReportStatus
  targetUrl?: string | null
  createdAt: unknown
  updatedAt?: unknown
  reporterUserId: string
  /** Snapshot at report time: task title, worker/user name, review stars, or message text. */
  targetLabel?: string | null
  reporterEmail?: string | null
  reporter?: {
    id: string
    email: string
    profile?: { name?: string | null } | null
  } | null
}

export type ReportPage = {
  items: ReportRow[]
  nextCursor?: string | null
}

export type AdminReportsVariables = {
  id?: string
  status?: ReportStatus
  targetType?: ReportTargetType
  about?: string
  first: number
  after?: string
}

/** Null, for every type, unless one is asked for: none is out of sight (FE-674). */
export function parseReportTargetType(
  value: string | null | undefined,
): ReportTargetType | null {
  return REPORT_TARGET_TYPES.find((type) => type === value) ?? null
}

export function toAdminReportsVariables(input: {
  status: ReportStatusFilter
  targetType: ReportTargetTypeFilter
  /** A user id: only reports about that person and what they posted or wrote. */
  about?: string | null
  after?: string | null
  first?: number
}): AdminReportsVariables {
  const vars: AdminReportsVariables = {
    first: input.first ?? REPORT_PAGE_SIZE,
  }
  if (input.status !== 'ALL') vars.status = input.status
  if (input.targetType !== 'ALL') vars.targetType = input.targetType
  if (input.about) vars.about = input.about
  if (input.after) vars.after = input.after
  return vars
}

export function reporterLabel(report: ReportRow): string {
  const name = report.reporter?.profile?.name?.trim()
  if (name) return name
  const email =
    report.reporter?.email?.trim() || report.reporterEmail?.trim()
  if (email) return email
  return report.reporterUserId
}

/** Their page in the panel. Null once their account is gone. */
export function reporterHref(report: ReportRow): string | null {
  return report.reporter ? `/users/${report.reporter.id}` : null
}

/** What it is about, as it was when it was reported. */
export function taskTitle(report: ReportRow): string {
  // The API counts one star as "1 stars".
  const title = report.targetLabel?.trim().replace('(1 stars)', '(1 star)')
  if (title) return title
  return `${reportTypeLabel(report.targetType)} ${report.targetId}`
}

/** A report in one line: what it is about, why, and who sent it. */
export function reportWords(report: ReportRow): string {
  // A reported message can be long, and it is what someone wrote.
  const title = feedbackPreview(taskTitle(report))
  const isQuote = report.targetType === 'MESSAGE' && report.targetLabel?.trim()
  const reason = reportReasonLabel(report.reason)
  return `${isQuote ? `“${title}”` : title}, reported as “${reason}” by ${reporterLabel(report)}`
}

/** The heading of a report. What was reported in a message is under it. */
export function reportHeading({ targetType, targetLabel }: ReportRow): string {
  const name = targetLabel?.trim()
  switch (targetType) {
    case 'TASK':
      return `Report about ${name ? `the task “${name}”` : 'a task'}`
    case 'WORKER':
      return `Report about ${name ? `the worker ${name}` : 'a worker'}`
    case 'USER':
      return `Report about ${name || 'a person'}`
    case 'REVIEW':
      return 'Report about a review'
    case 'MESSAGE':
      return 'Report about a message'
  }
}
