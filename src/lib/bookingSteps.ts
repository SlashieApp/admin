import { OrderStatus } from '@codegen/schema'

import { inWords, shortDay, shortWhen } from '@/lib/dossier'
import type { StateTone } from '@/lib/stateTone'

type Booking = {
  id: string
  status: string
  workerUserId: string
  bookedStart: unknown
  bookedEnd?: unknown
  closedAt?: unknown
  pendingRequest?: {
    kind: string
    requestedByUserId: string
    requestedAt: unknown
    proposedSlots: readonly { start: unknown }[]
  } | null
  rescheduleHistory: readonly {
    previousStart: unknown
    start: unknown
    requestedByUserId: string
    confirmedAt: unknown
  }[]
}

/** A row of the task's log, as the API sends it. */
type LogRow = { type: string; orderId?: string | null; createdAt: unknown }

/**
 * When things happened on a booking. This is read from the task's log: only the
 * two people on a booking get its invoice from the API, and whether the worker
 * is on the way.
 */
export type BookingLog = {
  onTheWay: unknown
  invoiceSent: unknown
  /** The customer does not agree with the invoice that was sent last. */
  invoiceDisputed: unknown
  invoicePaid: unknown
}

function timeOf(value: unknown): number {
  return value == null ? 0 : Date.parse(String(value)) || 0
}

export function bookingLog(
  booking: Pick<Booking, 'id' | 'rescheduleHistory'>,
  log: readonly LogRow[],
): BookingLog {
  /** The last time it happened on this booking, after `since`. */
  function last(type: string, since = 0): unknown {
    let found: unknown = null
    for (const row of log) {
      if (row.type !== type || row.orderId !== booking.id) continue
      if (timeOf(row.createdAt) <= Math.max(since, timeOf(found))) continue
      found = row.createdAt
    }
    return found
  }
  const moved = booking.rescheduleHistory.map((one) => timeOf(one.confirmedAt))
  const invoiceSent = last('INVOICE_SENT')
  return {
    // They set off for a time that is not the booked one any more.
    onTheWay: last('WORKER_ON_THE_WAY', Math.max(0, ...moved)),
    invoiceSent,
    // A new invoice takes the dispute away.
    invoiceDisputed: last('INVOICE_DISPUTED', timeOf(invoiceSent)),
    invoicePaid: last('INVOICE_PAID'),
  }
}

export type BookingStep = { words: string; isReached: boolean; isNow: boolean }

/** The API stops saying that a worker is on the way after this at the latest. */
const ON_THE_WAY_MS = 3 * 60 * 60 * 1000

/**
 * How far a booking is, in the four steps of the website's bar and by its rules
 * (`bookingProgress.ts` there). A request to change it does not move it. Null
 * for a cancelled one, and for one completed before there were invoices.
 */
export function bookingSteps(
  booking: Pick<Booking, 'status' | 'bookedStart'>,
  log: BookingLog,
  now: number = Date.now(),
): BookingStep[] | null {
  if (booking.status === OrderStatus.Cancelled) return null
  if (booking.status === OrderStatus.Completed && !log.invoicePaid) return null

  const onTheWay =
    !log.invoiceSent &&
    Boolean(log.onTheWay) &&
    now - timeOf(log.onTheWay) < ON_THE_WAY_MS
  const at = log.invoicePaid
    ? 3
    : log.invoiceSent
      ? 2
      : onTheWay || dayHasCome(booking.bookedStart, now)
        ? 1
        : 0
  // Not a step of its own: a worker who never says it leaves no gap.
  return ['Booked', onTheWay ? 'On the way' : 'Job day', 'Invoice sent', 'Paid'].map(
    (words, step) => ({ words, isReached: step <= at, isNow: step === at }),
  )
}

function dayHasCome(start: unknown, now: number): boolean {
  const at = timeOf(start)
  if (!at) return false
  return at <= now || new Date(at).toDateString() === new Date(now).toDateString()
}

/** "23 Dec, 14:30" with spaces that no line breaks at. */
function whole(value: unknown, now?: number): string {
  return shortWhen(value, now).replaceAll(' ', '\u00a0')
}

/** "23 Dec, 14:30 → 16:30". The day of the end is said only when it is another. */
export function timeSpan(start: unknown, end: unknown, now?: number): string {
  const from = whole(start, now)
  const to = whole(end, now)
  if (!to) return from
  const sameDay = shortDay(start, { now }) === shortDay(end, { now })
  return `${from} → ${sameDay ? to.split(',\u00a0')[1] : to}`
}

/** Everything about one booking. `names`: who is on the task, by user id. */
export function bookingFacts(
  booking: Booking,
  log: BookingLog,
  names: ReadonlyMap<string, { name: string }>,
  now?: number,
): [label: string, words: string][] {
  const when = (value: unknown) => whole(value, now)
  /** Only the two people on a booking can ask to change it. */
  const askedBy = (id: string) =>
    `asked by ${names.get(id)?.name ?? (id === booking.workerUserId ? 'the worker' : 'the customer')}`
  const facts: [string, string][] = [
    ['Booked', timeSpan(booking.bookedStart, booking.bookedEnd, now)],
  ]

  const { pendingRequest: asked } = booking
  if (asked) {
    const slots = asked.proposedSlots.map((slot) => when(slot.start))
    const to = slots.length ? ` to ${slots.join(' or ')}` : ''
    facts.push([
      'Pending request',
      `${inWords(asked.kind)}${to} · ${askedBy(asked.requestedByUserId)}, ${when(asked.requestedAt)}`,
    ])
  }
  for (const change of booking.rescheduleHistory) {
    facts.push([
      'Rescheduled',
      `${when(change.previousStart)} → ${when(change.start)} · ${askedBy(change.requestedByUserId)}, confirmed ${when(change.confirmedAt)}`,
    ])
  }
  const events: [string, unknown][] = [
    ['On the way', log.onTheWay],
    ['Invoice sent', log.invoiceSent],
    ['Invoice disputed', log.invoiceDisputed],
    ['Marked as paid', log.invoicePaid],
    ['Closed', booking.closedAt],
  ]
  for (const [label, at] of events) {
    if (at) facts.push([label, when(at)])
  }
  return facts
}

const TONES: Record<string, StateTone> = {
  ACTIVE: 'plain',
  RESCHEDULING: 'warn',
  CANCEL_REQUESTED: 'warn',
  CONFLICT: 'warn',
  COMPLETED: 'done',
  CANCELLED: 'off',
}

/** Where a booking stands. Amber: one of the two waits for the other. */
export function bookingState(status: string): { words: string; tone: StateTone } {
  return { words: inWords(status), tone: TONES[status] ?? 'plain' }
}
