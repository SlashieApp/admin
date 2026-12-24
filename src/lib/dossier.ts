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

/** Someone the log is about. It has their id, and the page has most names. */
export type LogPerson = { id: string | null; name: string }

export type ActivityRow = {
  id: string
  title: string
  body: string
  at: string
  kind: 'flash' | 'timeline'
  /** Who did it, when the log says so. */
  by: LogPerson | null
  /** Who got it in Messages. */
  to: LogPerson[]
}

/** `AdminTaskActivity`: Messages flashes plus task timeline events (no chat messages). */
type ActivityLike = {
  source?: string | null
  type?: string | null
  title?: string | null
  body?: string | null
  createdAt?: string | null
  actorUserId?: string | null
  /** Set when it was done with an AI key: which one, and whose it is. */
  actorLabel?: string | null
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

/** `TaskSuspensionReason` values (BE-108) in words, on a `TASK_SUSPENDED` row. */
const SUSPENSION_REASONS: Record<string, string> = {
  SLASHIE: 'suspended by Slashie',
  POSTER_SUSPENDED: "the poster's account is disabled",
}

/** On a `TASK_UNSUSPENDED` row they say which suspension was lifted. */
const LIFTED_SUSPENSIONS: Record<string, string> = {
  SLASHIE: 'It was suspended by Slashie',
  POSTER_SUSPENDED: "It was suspended because the poster's account was disabled",
}

/** `CONTACT_METHOD` and `contactMethod` → "contact method". */
function lowerWords(value: unknown): string {
  return String(value)
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .replace(/_/g, ' ')
}

/** Names of fields that do not read as words by themselves. */
const FIELD_WORDS: Record<string, string> = {
  datetime: 'date and time',
  // The API changes the older field along with `paymentMethods`.
  'payment method': 'payment methods',
}

type LogData = { fields?: unknown; reason?: unknown; admin?: unknown }

/** What the log keeps beside an event. Null when it is no JSON. */
function logData(body: string | null | undefined): LogData | null {
  try {
    const data: unknown = JSON.parse(body ?? '')
    return data && typeof data === 'object' ? data : null
  } catch {
    return null
  }
}

/**
 * Timeline `body` JSON in words:
 * `{"fields":["BUDGET","DATETIME"]}` → "Changed: budget, date and time";
 * `{"reason":"SLASHIE"}` → "Reason: suspended by Slashie" (or "Reason: the poster's account is disabled");
 * other JSON as is.
 */
export function timelineBody(
  body: string | null | undefined,
  type?: string | null,
): string {
  const raw = body?.trim()
  if (!raw || raw === '{}') return ''
  const data = logData(raw)
  const parts: string[] = []
  if (Array.isArray(data?.fields) && data.fields.length > 0) {
    const fields = data.fields.map((field) => {
      const words = lowerWords(field)
      return FIELD_WORDS[words] ?? words
    })
    parts.push(`Changed: ${[...new Set(fields)].join(', ')}`)
  }
  if (typeof data?.reason === 'string' && data.reason.trim()) {
    const reason = data.reason.trim()
    const lifted =
      type === 'TASK_UNSUSPENDED' ? LIFTED_SUSPENSIONS[reason] : undefined
    parts.push(
      lifted ?? `Reason: ${SUSPENSION_REASONS[reason] ?? lowerWords(reason)}`,
    )
  }
  return parts.length > 0 ? parts.join(' · ') : raw
}

type Names = ReadonlyMap<string, { name: string }>

/** Someone the page has no name for, such as when their account is gone. */
const UNKNOWN_PERSON = 'an unknown person'

/**
 * Who did something on a task. Only an admin suspends one, and an admin's edit
 * says that it is one. They are not on the task, so the page has no name.
 */
function doneBy(item: ActivityLike, names: Names): LogPerson | null {
  const id = item.actorUserId || null
  const label = item.actorLabel?.trim()
  if (label) return { id, name: label }
  if (!id) return null
  const isAdmin =
    item.type === 'TASK_SUSPENDED' ||
    item.type === 'TASK_UNSUSPENDED' ||
    logData(item.body)?.admin === true
  const name = names.get(id)?.name ?? (isAdmin ? 'an admin' : UNKNOWN_PERSON)
  return { id, name }
}

/** What happened on a task, newest first. `names`: who is on it, by user id. */
export function activityFromDossier(
  activity: Array<ActivityLike | null | undefined> | null | undefined,
  names: Names,
): ActivityRow[] {
  const rows: ActivityRow[] = []
  for (const item of activity ?? []) {
    if (!item) continue
    const kind: ActivityRow['kind'] =
      String(item.source || '').toUpperCase() === 'FLASH' ? 'flash' : 'timeline'
    const timeline = kind === 'timeline'
    rows.push({
      id: `${kind}-${item.type}-${item.createdAt}-${rows.length}`,
      // Timeline rows carry the raw event type as the title and JSON data as the body.
      // A flash without a title falls back to its type in words (`TASK_REOPENED` → "Task reopened").
      title: timeline
        ? timelineTitle(item.type)
        : item.title?.trim() || timelineTitle(item.type),
      body:
        (timeline ? timelineBody(item.body, item.type) : item.body?.trim()) ??
        '',
      at: String(item.createdAt ?? ''),
      kind,
      by: doneBy(item, names),
      to: (item.visibleToUserIds ?? []).map((id) => ({
        id,
        name: names.get(id)?.name ?? UNKNOWN_PERSON,
      })),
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

/** The same, with "today" for one of this day: "today, 09:12". */
export function recentWhen(value: unknown, now: number = Date.now()): string {
  const when = formatWhen(value)
  return waitedWords(value, now) === 'today'
    ? when.replace(/^[^,]+/, 'today')
    : when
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
    return `${currency} ${amount}`
  }
}

/** "1 task", "10 tasks", "17 people". */
export function countWords(count: number, one: string, many = `${one}s`): string {
  return `${count.toLocaleString('en-GB')} ${count === 1 ? one : many}`
}
