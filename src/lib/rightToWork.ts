import { waitedWords } from '@/lib/dossier'
import type { StateTone } from '@/lib/stateTone'

/**
 * A worker's right to work, checked by a person and recorded here (BE-158,
 * FE-646, BE-174). There are two ways: a Home Office share code, checked on
 * gov.uk with the date of birth, and a British or Irish passport the admin
 * sees for themselves. The API holds the rules; this names what the panel
 * shows and turns the two date fields into what the API takes.
 */

export type RightToWorkView = {
  status: string
  /** How the check `status` speaks of is done. */
  method?: string | null
  /** The kind of check that waits now, a first one or a renewal. */
  pendingMethod?: string | null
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

/** Where a share code is checked. */
export const GOV_UK_CHECK = 'https://www.gov.uk/view-right-to-work'

const ASKED_FOR_EITHER = 'The worker has to send a share code or ask for a passport check.'
const HAS_ENDED = 'The right on record has ended.'

export const RIGHT_TO_WORK_STATES: Record<
  RightToWorkState,
  {
    label: string
    tone: 'plain' | 'warn' | 'ok'
    /** While a check waits, what to do comes from the kind of check. */
    note: string
  }
> = {
  nothingSent: {
    label: 'Nothing sent',
    tone: 'plain',
    note: 'This worker has not sent a share code or asked for a passport check.',
  },
  waiting: {
    label: 'Waiting for a check',
    tone: 'warn',
    note: '',
  },
  verified: {
    label: 'Verified',
    tone: 'ok',
    note: 'Nothing to do.',
  },
  recheckDue: {
    label: 'Verified, recheck due',
    tone: 'warn',
    note: 'The worker has been asked for a new check. Nothing to do until they send a share code or ask for a passport check.',
  },
  renewalWaiting: {
    label: 'Verified, new check waiting',
    tone: 'warn',
    note: 'The worker stays verified until the end date either way.',
  },
  failed: {
    label: 'Failed',
    tone: 'warn',
    note: ASKED_FOR_EITHER,
  },
  expired: {
    label: 'Expired',
    tone: 'warn',
    note: `${HAS_ENDED} ${ASKED_FOR_EITHER}`,
  },
}

/**
 * The same states in a list, after a dot. A row of two lines has no heading, so
 * there the words also say what they are about.
 */
const IN_A_LIST: Record<
  RightToWorkState,
  { words: string; alone: string; tone: StateTone }
> = {
  nothingSent: { words: 'Nothing sent', alone: 'No check yet', tone: 'draft' },
  waiting: { words: 'Waiting', alone: 'Check waiting', tone: 'warn' },
  verified: { words: 'Verified', alone: 'Verified', tone: 'done' },
  recheckDue: { words: 'Recheck due', alone: 'Recheck due', tone: 'warn' },
  renewalWaiting: {
    words: 'New check waiting',
    alone: 'New check waiting',
    tone: 'warn',
  },
  failed: { words: 'Failed', alone: 'Check failed', tone: 'bad' },
  expired: { words: 'Expired', alone: 'Check expired', tone: 'bad' },
}

/** What a list shows for a worker's right to work. */
export function rightToWorkInList(check: RightToWorkView | null | undefined) {
  // A right can end while the check that renews it waits. That check is the work.
  const state =
    check?.status === 'EXPIRED' && check.pendingMethod
      ? 'renewalWaiting'
      : rightToWorkState(check)
  return { state, ...IN_A_LIST[state] }
}

/**
 * The check that waits and how long it has: "Share code, 1 day". Null for none.
 * The API gives the date of a first check only, so a renewal has no days.
 */
export function waitingCheckWords(
  check: RightToWorkView | null | undefined,
  now?: number,
): string | null {
  const kind = checkOf(check?.pendingMethod)
  if (!check || !kind) return null
  const waited =
    check.status === 'PENDING' ? waitedWords(check.submittedAt, now) : 'renewal'
  return waited ? `${kind.short}, ${waited}` : kind.short
}

/**
 * How long the check that waits has done so, on a worker's page: "1 day
 * waiting". A renewal has no days, for the same reason.
 */
export function waitingSince(
  check: RightToWorkView | null | undefined,
  now?: number,
): string {
  const kind = checkOf(check?.pendingMethod)
  if (!check || !kind) return ''
  if (check.status !== 'PENDING') return 'New check'
  const waited = waitedWords(check.submittedAt, now)
  if (!waited) return ''
  return waited === 'today' ? `${kind.sentLabel} today` : `${waited} waiting`
}

/** The API's `RightToWorkMethod`. */
export type RightToWorkMethod = 'SHARE_CODE' | 'MANUAL_PASSPORT' | 'PASSPORT'

/** The kinds an admin records. A provider sends its own result (BE-160). */
export type RecordableMethod = Exclude<RightToWorkMethod, 'PASSPORT'>

export type RightToWorkCheck = {
  /** Names the kind of check on the panel. */
  label: string
  /** The same in a list. */
  short: string
  /** What the worker did, while a first check waits and while a new one does. */
  asked: string
  askedAgain: string
  /** What to do while one waits. */
  waitingNote: string
  /** What the "sent" date is for this kind. */
  sentLabel: string
}

/** One entry for each kind of check. */
export const RIGHT_TO_WORK_CHECKS: Record<RightToWorkMethod, RightToWorkCheck> = {
  SHARE_CODE: {
    label: 'Share code',
    short: 'Share code',
    asked: 'Sent a share code',
    askedAgain: 'Sent a new share code',
    waitingNote: 'Check the code on gov.uk with the date of birth, then record the result.',
    sentLabel: 'Sent',
  },
  MANUAL_PASSPORT: {
    label: 'British or Irish passport, manual check',
    short: 'Passport',
    asked: 'Asked for a passport check',
    askedAgain: 'Asked for a new passport check',
    waitingNote:
      'Contact the worker and see the passport yourself. Compare it with the name and date of birth here, then record the result.',
    sentLabel: 'Asked for',
  },
  PASSPORT: {
    label: 'Passport, checked by the provider',
    short: 'Passport',
    asked: 'Sent a passport to the provider',
    askedAgain: 'Sent a passport to the provider again',
    waitingNote: 'The provider is checking the passport. The result comes in by itself.',
    sentLabel: 'Sent',
  },
}

/** What the form for a result says, for each kind an admin records. */
export const RIGHT_TO_WORK_RECORDS: Record<
  RecordableMethod,
  {
    /** Said above the buttons. */
    rule: string
    /** Under the end date. */
    endDateHint: string
    /** Said on the fold the dates are kept in; null shows them straight away. */
    datesFold: string | null
  }
> = {
  SHARE_CODE: {
    rule: 'You need the share code and the date of birth above.',
    endDateHint: 'Leave empty if gov.uk shows no time limit.',
    datesFold: null,
  },
  MANUAL_PASSPORT: {
    rule: 'Do not take a photo or a copy, and do not write the passport number down. Slashie keeps only the result, the date and who checked.',
    endDateHint:
      'Leave empty: a British or Irish citizen has no time limit, even when the passport has run out.',
    datesFold: 'Add an end date (not needed for a British or Irish passport)',
  },
}

function checkOf(method: string | null | undefined): RightToWorkCheck | null {
  return RIGHT_TO_WORK_CHECKS[method as RightToWorkMethod] ?? null
}

/** The check that waits now, a first one or a new one. Null for none. */
export function waitingCheck(
  check: RightToWorkView | null | undefined,
): RightToWorkCheck | null {
  return checkOf(check?.pendingMethod)
}

/** The name of a kind of check, or null for none (or one this panel does not know). */
export function rightToWorkCheckLabel(method: string | null | undefined): string | null {
  return checkOf(method)?.label ?? null
}

export type RightToWorkPanel = {
  state: RightToWorkState
  label: string
  tone: 'plain' | 'warn' | 'ok'
  note: string
  /** The kind of check that waits, else the kind behind the result on file. */
  check: RightToWorkCheck | null
  /**
   * What can be recorded now. `direct`: nothing waits, so the admin records
   * a passport check they did on their own. Null: a provider's check waits.
   */
  record: { method: RecordableMethod; direct: boolean } | null
  /** A direct result takes the place of a right that stands now. */
  standing: boolean
}

/** Everything the panel shows for a worker's right to work. */
export function rightToWorkPanel(
  check: RightToWorkView | null | undefined,
): RightToWorkPanel {
  const state = rightToWorkState(check)
  const { label, tone, note } = RIGHT_TO_WORK_STATES[state]
  const pending = check?.pendingMethod ?? null
  const waiting = checkOf(pending)
  const record =
    pending === null
      ? ({ method: 'MANUAL_PASSPORT', direct: true } as const)
      : pending === 'SHARE_CODE' || pending === 'MANUAL_PASSPORT'
        ? ({ method: pending, direct: false } as const)
        : null
  return {
    state,
    label,
    tone,
    note: waiting
      ? // What they had to send has come.
        [waiting.waitingNote, state === 'expired' ? HAS_ENDED : note]
          .filter(Boolean)
          .join(' ')
      : note,
    check: waiting ?? checkOf(check?.method),
    record,
    standing: record?.direct === true && check?.status === 'VERIFIED',
  }
}

/** Asked before a result is recorded. */
export function recordQuestion(input: {
  method: RecordableMethod
  passed: boolean
  expiresAt: string | null
  /** From `rightToWorkPanel`. */
  standing: boolean
}): string {
  const end = input.expiresAt
    ? `, with the right to work ending on ${formatDay(input.expiresAt)}`
    : null
  if (input.method === 'SHARE_CODE') {
    if (!input.passed) {
      return 'Record this share code as failed? The worker is told to send a new one.'
    }
    return end
      ? `Record this share code as passed${end}? The worker is asked for a new check before then.`
      : 'Record this share code as passed, with no end date? Only do this if gov.uk shows no time limit.'
  }
  if (!input.passed) {
    return input.standing
      ? 'Record this passport check as failed? It takes the place of the right to work on file, so the worker loses the Verified tick.'
      : 'Record this passport check as failed? The worker can ask for another check or send a share code.'
  }
  return `Record this passport check as passed${end ?? ''}? Only do this if you have seen the British or Irish passport yourself and it belongs to this person.`
}

/** Said after a result is recorded. */
export function recordedMessage(input: {
  passed: boolean
  taxDetailsComplete: boolean
}): string {
  if (!input.passed) return 'Recorded as failed.'
  return input.taxDetailsComplete
    ? 'Recorded as passed.'
    : 'Recorded as passed. The Verified tick shows once their tax details are on file too.'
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

/**
 * Day, month and year as the numbers gov.uk asks for. Null when not given. A
 * date of birth is a calendar day: it is read in UTC so it never shifts.
 */
export function birthDateParts(
  value: unknown,
): [day: number, month: number, year: number] | null {
  const date = value == null || value === '' ? null : new Date(String(value))
  if (!date || Number.isNaN(date.getTime())) return null
  return [date.getUTCDate(), date.getUTCMonth() + 1, date.getUTCFullYear()]
}

/** The same in words: "4 March 1990". */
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

export type PassedDates = {
  expiresAt: string | null
  recheckAt: string | null
}

/** What is wrong with the dates, and the field it is about. */
export type DateError = { error: string; field: 'endDate' | 'recheckDate' }

/**
 * What a Passed result sends. Both dates are optional: no end date means the
 * right has no time limit; no recheck date lets the API set it (30 days
 * before the end). The end is the end of that day, local time.
 */
export function passedDates(
  endDate: string,
  recheckDate: string,
  now: Date = new Date(),
): PassedDates | DateError {
  const wrongEnd = (error: string): DateError => ({ error, field: 'endDate' })
  const wrongRecheck = (error: string): DateError => ({
    error,
    field: 'recheckDate',
  })
  const hasEnd = endDate.trim() !== ''
  const hasRecheck = recheckDate.trim() !== ''
  if (!hasEnd) {
    if (hasRecheck) return wrongEnd('A recheck date needs an end date.')
    return { expiresAt: null, recheckAt: null }
  }
  const end = parseDay(endDate, true)
  if (!end) return wrongEnd('Enter the end date as a real date.')
  if (end.getTime() <= now.getTime()) {
    return wrongEnd(
      'The end date must be in the future. If the right has ended, record Failed.',
    )
  }
  if (!hasRecheck) return { expiresAt: end.toISOString(), recheckAt: null }
  const recheck = parseDay(recheckDate, false)
  if (!recheck) return wrongRecheck('Enter the recheck date as a real date.')
  if (recheck.getTime() >= end.getTime()) {
    return wrongRecheck('The recheck date must be before the end date.')
  }
  return { expiresAt: end.toISOString(), recheckAt: recheck.toISOString() }
}

/** The API's error codes for this action, in plain words. */
const ERRORS: Record<string, string> = {
  USER_NOT_FOUND: 'This user no longer exists.',
  NOT_A_WORKER: 'This user is not a worker.',
  RIGHT_TO_WORK_NOT_SUBMITTED: 'That check is no longer waiting. Reload the page.',
  RIGHT_TO_WORK_SHARE_CODE_WAITING:
    'A share code is waiting, so check that first. Reload the page.',
  RIGHT_TO_WORK_METHOD_INVALID: 'This kind of check cannot be recorded here.',
  INVALID_RIGHT_TO_WORK_EXPIRY: 'The end date must be in the future.',
  INVALID_RIGHT_TO_WORK_RECHECK: 'The recheck date must be before the end date.',
}

export function rightToWorkErrorMessage(message: string): string {
  return ERRORS[message.trim()] ?? message
}
