/**
 * A worker's right to work share code, checked by hand on gov.uk and
 * recorded here (BE-158 / FE-646). The API holds the rules; this names what
 * the panel shows and turns the two date fields into what the API takes.
 */

export type RightToWorkView = {
  status: string
  shareCode?: string | null
  submittedAt?: unknown
  checkedAt?: unknown
  expiresAt?: unknown
  recheckAt?: unknown
  recheckDue: boolean
  renewalPending: boolean
  renewalShareCode?: string | null
}

export type RightToWorkState =
  | 'nothingSent'
  | 'waiting'
  | 'verified'
  | 'recheckDue'
  | 'renewalWaiting'
  | 'failed'
  | 'expired'

/** The one place that decides which state the panel is in. */
export function rightToWorkState(
  check: RightToWorkView | null | undefined,
): RightToWorkState {
  if (!check) return 'nothingSent'
  switch (check.status) {
    case 'PENDING':
      return 'waiting'
    case 'FAILED':
      return 'failed'
    case 'EXPIRED':
      return 'expired'
    case 'VERIFIED':
      if (check.renewalPending) return 'renewalWaiting'
      return check.recheckDue ? 'recheckDue' : 'verified'
    default:
      return 'nothingSent'
  }
}

export const RIGHT_TO_WORK_STATES: Record<
  RightToWorkState,
  {
    label: string
    tone: 'plain' | 'warn' | 'ok'
    /** A code is waiting, so Passed and Failed can be recorded. */
    canRecord: boolean
    note: string
  }
> = {
  nothingSent: {
    label: 'Nothing sent',
    tone: 'plain',
    canRecord: false,
    note: 'This worker has not sent a share code.',
  },
  waiting: {
    label: 'Waiting for a check',
    tone: 'warn',
    canRecord: true,
    note: 'Check the code on gov.uk with the date of birth, then record the result.',
  },
  verified: {
    label: 'Verified',
    tone: 'ok',
    canRecord: false,
    note: 'Nothing to do.',
  },
  recheckDue: {
    label: 'Verified, recheck due',
    tone: 'warn',
    canRecord: false,
    note: 'The worker has been asked for a new share code. Nothing to check until they send it.',
  },
  renewalWaiting: {
    label: 'Verified, new code waiting',
    tone: 'warn',
    canRecord: true,
    note: 'Check the new code on gov.uk. The worker stays verified until the end date either way.',
  },
  failed: {
    label: 'Failed',
    tone: 'warn',
    canRecord: false,
    note: 'The worker has to send a new share code.',
  },
  expired: {
    label: 'Expired',
    tone: 'warn',
    canRecord: false,
    note: 'The right on record has ended. The worker has to send a new share code.',
  },
}

/** The code to check now: the renewal while one waits, else the first one. */
export function codeToCheck(check: RightToWorkView | null | undefined): string | null {
  if (!check) return null
  if (check.renewalPending && check.renewalShareCode) return check.renewalShareCode
  return check.shareCode?.trim() || null
}

/** gov.uk shows a share code in threes: `W12 345 678`. */
export function formatShareCode(code: string): string {
  const clean = code.replace(/[\s-]/g, '').toUpperCase()
  return clean.replace(/(.{3})(?=.)/g, '$1 ')
}

/** A date of birth is a calendar day: read it in UTC so it never shifts. */
export function formatBirthDate(value: unknown): string {
  if (value == null || value === '') return '—'
  const date = new Date(String(value))
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

export function formatDay(value: unknown): string {
  if (value == null || value === '') return '—'
  const date = new Date(String(value))
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

function parseDay(value: string, endOfDay: boolean): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim())
  if (!match) return null
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])]
  const date = endOfDay
    ? new Date(year, month - 1, day, 23, 59, 59, 999)
    : new Date(year, month - 1, day)
  return date.getMonth() === month - 1 && date.getDate() === day ? date : null
}

/**
 * What a Passed result sends. Both dates are optional: no end date means the
 * right has no time limit; no recheck date lets the API set it (30 days
 * before the end). The end is the end of that day, local time.
 */
export function passedDates(
  endDate: string,
  recheckDate: string,
  now: Date = new Date(),
): { expiresAt: string | null; recheckAt: string | null } | { error: string } {
  const hasEnd = endDate.trim() !== ''
  const hasRecheck = recheckDate.trim() !== ''
  if (!hasEnd) {
    if (hasRecheck) return { error: 'A recheck date needs an end date.' }
    return { expiresAt: null, recheckAt: null }
  }
  const end = parseDay(endDate, true)
  if (!end) return { error: 'Enter the end date as a real date.' }
  if (end.getTime() <= now.getTime()) {
    return { error: 'The end date must be in the future. If the right has ended, record Failed.' }
  }
  if (!hasRecheck) return { expiresAt: end.toISOString(), recheckAt: null }
  const recheck = parseDay(recheckDate, false)
  if (!recheck) return { error: 'Enter the recheck date as a real date.' }
  if (recheck.getTime() >= end.getTime()) {
    return { error: 'The recheck date must be before the end date.' }
  }
  return { expiresAt: end.toISOString(), recheckAt: recheck.toISOString() }
}

/** The API's error codes for this action, in plain words. */
const ERRORS: Record<string, string> = {
  USER_NOT_FOUND: 'This user no longer exists.',
  NOT_A_WORKER: 'This user is not a worker.',
  RIGHT_TO_WORK_NOT_SUBMITTED: 'There is no share code waiting. Reload the page.',
  INVALID_RIGHT_TO_WORK_EXPIRY: 'The end date must be in the future.',
  INVALID_RIGHT_TO_WORK_RECHECK: 'The recheck date must be before the end date.',
}

export function rightToWorkErrorMessage(message: string): string {
  return ERRORS[message.trim()] ?? message
}
