export type FeedbackCategory =
  | 'BUG'
  | 'RATING'
  | 'FEATURE_REQUEST'
  | 'GENERAL'

export type FeedbackStatus = 'OPEN' | 'REVIEWED' | 'REPLIED' | 'DISMISSED'

export const FEEDBACK_PAGE_SIZE = 100
export const FEEDBACK_PREVIEW_CHARS = 120

export const FEEDBACK_STATUSES: FeedbackStatus[] = [
  'OPEN',
  'REVIEWED',
  'REPLIED',
  'DISMISSED',
]

export const FEEDBACK_CATEGORIES: FeedbackCategory[] = [
  'BUG',
  'RATING',
  'FEATURE_REQUEST',
  'GENERAL',
]

export const FEEDBACK_CATEGORY_LABELS: Record<FeedbackCategory, string> = {
  BUG: 'Bug',
  RATING: 'Rating',
  FEATURE_REQUEST: 'Feature request',
  GENERAL: 'General',
}

const FEEDBACK_STATUS_LABELS: Record<FeedbackStatus, string> = {
  OPEN: 'Open',
  REVIEWED: 'Reviewed',
  REPLIED: 'Replied',
  DISMISSED: 'Dismissed',
}

export function feedbackStatusLabel(status: FeedbackStatus): string {
  return FEEDBACK_STATUS_LABELS[status]
}

export type FeedbackStatusFilter = FeedbackStatus | 'ALL'
export type FeedbackCategoryFilter = FeedbackCategory | 'ALL'

export type FeedbackRow = {
  id: string
  userId?: string | null
  email: string
  name?: string | null
  category: FeedbackCategory
  rating?: number | null
  message: string
  pageUrl?: string | null
  userAgent?: string | null
  status: FeedbackStatus
  ackEmailSentAt?: unknown
  createdAt: unknown
  updatedAt?: unknown
}

export type FeedbackApiPayload = {
  id: string
  userId?: string | null
  email: string
  name?: string | null
  category: FeedbackCategory
  rating?: number | null
  message: string
  pageUrl?: string | null
  path?: string | null
  userAgent?: string | null
  status: FeedbackStatus
  ackEmailSentAt?: unknown
  createdAt: unknown
  updatedAt?: unknown
}

export type FeedbackPage = {
  items: FeedbackRow[]
  nextCursor?: string | null
}

export type FeedbackDraftReply = {
  subject: string
  bodyText: string
  bodyHtml?: string | null
}

export type AdminFeedbacksVariables = {
  id?: string
  status?: FeedbackStatus
  category?: FeedbackCategory
  email?: string
  first: number
  after?: string
}

/** Null, for every category, unless one is asked for. */
export function parseFeedbackCategory(
  value: string | null | undefined,
): FeedbackCategory | null {
  return FEEDBACK_CATEGORIES.find((category) => category === value) ?? null
}

export function toAdminFeedbacksVariables(input: {
  status: FeedbackStatusFilter
  category: FeedbackCategoryFilter
  /** Only feedback left with this email address. */
  email?: string | null
  after?: string | null
  first?: number
}): AdminFeedbacksVariables {
  const vars: AdminFeedbacksVariables = {
    first: input.first ?? FEEDBACK_PAGE_SIZE,
  }
  if (input.status !== 'ALL') vars.status = input.status
  if (input.category !== 'ALL') vars.category = input.category
  if (input.email) vars.email = input.email
  if (input.after) vars.after = input.after
  return vars
}

export function categoryLabel(category: FeedbackCategory): string {
  return FEEDBACK_CATEGORY_LABELS[category]
}

/** "4 of 5". Null when they gave no stars. */
export function ratingLabel(rating: number | null | undefined): string | null {
  return rating ? `${rating} of 5` : null
}

export function feedbackPreview(
  message: string,
  max = FEEDBACK_PREVIEW_CHARS,
): string {
  const text = message.trim()
  if (text.length <= max) return text
  return `${text.slice(0, max - 1).trimEnd()}…`
}

export function submitterLabel(row: FeedbackRow): string {
  const name = row.name?.trim()
  if (name) return name
  const email = row.email?.trim()
  if (email) return email
  return row.userId?.trim() || 'Guest'
}

/** A message in one line: who wrote it, and how it starts. */
export function feedbackWords(row: FeedbackRow): string {
  return `${submitterLabel(row)}: “${feedbackPreview(row.message)}”`
}

export function submitterHref(row: FeedbackRow): string | null {
  const id = row.userId?.trim()
  return id ? `/users/${id}` : null
}

export function feedbackFromApi(row: FeedbackApiPayload): FeedbackRow {
  const pageUrl = row.pageUrl?.trim() || row.path?.trim() || null
  return {
    id: row.id,
    userId: row.userId ?? null,
    email: row.email,
    name: row.name ?? null,
    category: row.category,
    rating: row.rating ?? null,
    message: row.message,
    pageUrl,
    userAgent: row.userAgent ?? null,
    status: row.status,
    ackEmailSentAt: row.ackEmailSentAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  }
}
