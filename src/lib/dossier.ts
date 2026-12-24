export type Named = {
  id?: string | null
  userId?: string | null
  email?: string | null
  legalName?: string | null
  profile?: { name?: string | null } | null
  user?: { id?: string | null; email?: string | null } | null
}

export function displayName(entity: Named | null | undefined): string {
  const name = entity?.profile?.name?.trim()
  if (name) return name
  const legal = entity?.legalName?.trim()
  if (legal) return legal
  const email = entity?.email?.trim()
  if (email) return email
  return entity?.id?.trim() || '—'
}

export type LinkedWorkerRow = {
  id: string
  userId?: string | null
  workerId?: string | null
  label: string
  email?: string | null
  href?: string | null
}

type QuoteLike = {
  id?: string | null
  worker?: {
    id?: string | null
    email?: string | null
    profile?: { name?: string | null } | null
    worker?: Named | null
  } | null
}

type OrderLike = {
  id?: string | null
  workerUserId?: string | null
  worker?: Named | null
}

function userHref(userId: string | null | undefined): string | null {
  return userId ? `/users/${userId}` : null
}

export function linkedWorkersFromDossier(input: {
  workers?: Array<Named | null | undefined> | null
  quotes?: Array<QuoteLike | null | undefined> | null
  orders?: Array<OrderLike | null | undefined> | null
}): LinkedWorkerRow[] {
  const rows: LinkedWorkerRow[] = []
  const seen = new Set<string>()

  function push(row: LinkedWorkerRow) {
    const key = row.workerId || row.userId || row.id
    if (!key || seen.has(key)) return
    seen.add(key)
    if (row.workerId) seen.add(row.workerId)
    if (row.userId) seen.add(row.userId)
    rows.push({ ...row, href: row.href ?? userHref(row.userId) })
  }

  for (const worker of input.workers ?? []) {
    if (!worker?.id) continue
    const userId = worker.userId || worker.user?.id || null
    push({
      id: worker.id,
      workerId: worker.id,
      userId,
      label: displayName(worker),
      email: worker.email || worker.user?.email,
    })
  }

  for (const quote of input.quotes ?? []) {
    const nested = quote?.worker?.worker
    const userId = quote?.worker?.id || nested?.userId || nested?.user?.id || null
    if (nested?.id) {
      push({
        id: nested.id,
        workerId: nested.id,
        userId,
        label: displayName(nested),
        email: quote?.worker?.email,
      })
      continue
    }
    if (quote?.worker?.id) {
      push({
        id: quote.worker.id,
        userId: quote.worker.id,
        label: displayName(quote.worker),
        email: quote.worker.email,
      })
    }
  }

  for (const order of input.orders ?? []) {
    const userId =
      order?.workerUserId || order?.worker?.userId || order?.worker?.user?.id || null
    if (order?.worker?.id) {
      push({
        id: order.worker.id,
        workerId: order.worker.id,
        userId,
        label: displayName(order.worker),
        email: order.worker.email || order.worker.user?.email,
      })
      continue
    }
    if (userId) {
      push({
        id: userId,
        userId,
        label: userId,
      })
    }
  }

  return rows
}

/**
 * Newest first: the tasks of a person, and the bookings of a task. A reopened
 * task (BE-108) keeps the old cancelled booking next to the new one.
 */
export function newestFirst<T extends { createdAt?: unknown }>(
  rows: readonly T[] | null | undefined,
): T[] {
  const time = (row: T) => Date.parse(String(row.createdAt ?? '')) || 0
  return [...(rows ?? [])].sort((a, b) => time(b) - time(a))
}

export type ActivityRow = {
  id: string
  title: string
  body: string
  at: string
  kind: 'flash' | 'timeline'
}

/** `AdminTaskActivity`: Messages flashes plus task timeline events (no chat messages). */
type ActivityLike = {
  source?: string | null
  type?: string | null
  title?: string | null
  body?: string | null
  createdAt?: string | null
  actorUserId?: string | null
  visibleToUserIds?: string[] | null
}

/** `RESCHEDULE_WITHDRAWN` → "Reschedule withdrawn". */
export function inWords(value: string | null | undefined): string {
  const words = String(value ?? '').trim().toLowerCase().replace(/_/g, ' ')
  return words ? words[0].toUpperCase() + words.slice(1) : ''
}

/** Task activity log types in words (BE-106). */
export function timelineTitle(type: string | null | undefined): string {
  return inWords(type) || 'Activity'
}

/** `TaskSuspensionReason` values on `TASK_SUSPENDED` / `TASK_UNSUSPENDED` rows (BE-108), in words. */
const SUSPENSION_REASONS: Record<string, string> = {
  SLASHIE: 'suspended by Slashie',
  POSTER_SUSPENDED: "poster's account suspended",
}

function lowerWords(value: unknown): string {
  return String(value).toLowerCase().replace(/_/g, ' ')
}

/**
 * Timeline `body` JSON in words:
 * `{"fields":["BUDGET","DATETIME"]}` → "Changed: budget, datetime";
 * `{"reason":"SLASHIE"}` → "Reason: suspended by Slashie" (or "Reason: poster's account suspended");
 * other JSON as is.
 */
export function timelineBody(body: string | null | undefined): string {
  const raw = body?.trim()
  if (!raw) return ''
  try {
    const data = JSON.parse(raw) as { fields?: unknown; reason?: unknown }
    const parts: string[] = []
    if (Array.isArray(data.fields) && data.fields.length > 0) {
      parts.push(`Changed: ${data.fields.map(lowerWords).join(', ')}`)
    }
    if (typeof data.reason === 'string' && data.reason.trim()) {
      const reason = data.reason.trim()
      parts.push(`Reason: ${SUSPENSION_REASONS[reason] ?? lowerWords(reason)}`)
    }
    if (parts.length > 0) return parts.join(' · ')
  } catch {
    // Not JSON: show it as sent.
  }
  return raw
}

export function activityFromDossier(
  activity: Array<ActivityLike | null | undefined> | null | undefined,
): ActivityRow[] {
  const rows: ActivityRow[] = []
  for (const item of activity ?? []) {
    if (!item) continue
    const kind: ActivityRow['kind'] =
      String(item.source || '').toUpperCase() === 'FLASH' ? 'flash' : 'timeline'
    const meta = [
      item.actorUserId ? `Actor: ${item.actorUserId}` : '',
      item.visibleToUserIds?.length
        ? `Visible to: ${item.visibleToUserIds.join(', ')}`
        : '',
    ]
      .filter(Boolean)
      .join(' · ')
    const timeline = kind === 'timeline'
    rows.push({
      id: `${kind}-${item.type}-${item.createdAt}-${rows.length}`,
      // Timeline rows carry the raw event type as the title and JSON data as the body.
      // A flash without a title falls back to its type in words (`TASK_REOPENED` → "Task reopened").
      title: timeline
        ? timelineTitle(item.type)
        : item.title?.trim() || timelineTitle(item.type),
      body: [timeline ? timelineBody(item.body) : item.body?.trim(), meta]
        .filter(Boolean)
        .join(' · '),
      at: String(item.createdAt ?? ''),
      kind,
    })
  }
  return rows.sort((a, b) => (Date.parse(b.at) || 0) - (Date.parse(a.at) || 0))
}

export function formatWhen(value: unknown): string {
  if (value == null || value === '') return '—'
  const date = new Date(String(value))
  if (Number.isNaN(date.getTime())) return String(value)
  return date.toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/** The same day of the month comes round again after a year. This is well before. */
const YEAR_SAID_AFTER = 300 * 86_400_000

/**
 * A day, short enough for a list: "22 Dec". The year is said only for a day so
 * far off that it could be read as another year's.
 */
export function shortDay(
  value: unknown,
  {
    now = Date.now(),
    weekday = false,
    timeZone,
  }: { now?: number; weekday?: boolean; timeZone?: string } = {},
): string {
  const date = value == null || value === '' ? null : new Date(String(value))
  if (!date || Number.isNaN(date.getTime())) return ''
  const far = Math.abs(date.getTime() - now) > YEAR_SAID_AFTER
  return date
    .toLocaleDateString('en-GB', {
      weekday: weekday && !far ? 'short' : undefined,
      day: 'numeric',
      month: 'short',
      year: far ? 'numeric' : undefined,
      timeZone,
    })
    .replace(',', '')
}

/** The same with the time of day: "22 Dec, 11:40". */
export function shortWhen(value: unknown, now: number = Date.now()): string {
  const day = shortDay(value, { now })
  if (!day) return ''
  const time = new Date(String(value)).toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
  })
  return `${day}, ${time}`
}

/**
 * How many nights lie between a time and now: "today" for this day's, whatever
 * the hour, then "1 day". Empty when the time is not known.
 */
export function waitedWords(value: unknown, now: number = Date.now()): string {
  const date = value == null || value === '' ? null : new Date(String(value))
  if (!date || Number.isNaN(date.getTime())) return ''
  // A day can have 23 or 25 hours, so the nights are rounded.
  const nights = Math.round(
    (new Date(now).setHours(0, 0, 0, 0) - date.setHours(0, 0, 0, 0)) /
      86_400_000,
  )
  if (nights <= 0) return 'today'
  return nights === 1 ? '1 day' : `${nights} days`
}

const AGO_STEPS: Array<[unit: Intl.RelativeTimeFormatUnit, seconds: number]> = [
  ['year', 365 * 86_400],
  ['month', 30 * 86_400],
  ['day', 86_400],
  ['hour', 3_600],
  ['minute', 60],
]

/** "3 hours ago". Reads the same in every time zone, so the server can write it. */
export function formatAgo(value: unknown, now: number = Date.now()): string {
  const at = value == null || value === '' ? NaN : Date.parse(String(value))
  if (Number.isNaN(at)) return ''
  const seconds = Math.max(0, Math.round((now - at) / 1000))
  for (const [unit, size] of AGO_STEPS) {
    if (seconds >= size) {
      return new Intl.RelativeTimeFormat('en-GB').format(
        -Math.floor(seconds / size),
        unit,
      )
    }
  }
  return 'just now'
}

/** "£40", "£1,250", "£12.50": the amount as the website writes it. */
export function moneyWords(
  amount?: number | null,
  currency?: string | null,
): string {
  if (amount == null || Number.isNaN(amount)) return '—'
  try {
    return new Intl.NumberFormat('en-GB', {
      style: 'currency',
      currency: currency ?? 'GBP',
      minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(amount)
  } catch {
    // Not a currency that the browser knows.
    return formatMoney(amount, currency)
  }
}

export function formatMoney(
  amount?: number | null,
  currency?: string | null,
): string {
  if (amount == null || Number.isNaN(amount)) return '—'
  return `${currency ?? ''} ${amount}`.trim()
}

/** "1 task", "10 tasks", "17 people". */
export function countWords(count: number, one: string, many = `${one}s`): string {
  return `${count.toLocaleString('en-GB')} ${count === 1 ? one : many}`
}
