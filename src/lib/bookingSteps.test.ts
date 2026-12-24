import { describe, expect, it } from 'vitest'

import {
  bookingFacts,
  bookingLog,
  bookingState,
  bookingSteps,
  timeSpan,
} from './bookingSteps'

/** A time of this week in the reader's own time zone, as the page shows it. */
const at = (day: number, hour: number, minute = 0) =>
  new Date(2026, 11, day, hour, minute).toISOString()
const NOW = Date.parse(at(23, 12))

const BOOKING = {
  id: 'o1',
  status: 'ACTIVE',
  workerUserId: 'w1',
  bookedStart: at(24, 14, 30),
  bookedEnd: at(24, 16, 30),
  closedAt: null,
  pendingRequest: null,
  rescheduleHistory: [],
}
const NAMES = new Map([
  ['w1', { name: 'Robin Example' }],
  ['c1', { name: 'Jordan Example' }],
])
const row = (type: string, createdAt: string, orderId = 'o1') => ({
  type,
  orderId,
  createdAt,
})
const NOTHING = bookingLog(BOOKING, [])

describe('what the log says about a booking', () => {
  it('takes the last of each, and only of this booking', () => {
    const log = bookingLog(BOOKING, [
      row('INVOICE_SENT', at(24, 18)),
      row('INVOICE_SENT', at(24, 17)),
      row('INVOICE_PAID', at(25, 9), 'o2'),
      row('WORKER_ON_THE_WAY', at(24, 13)),
    ])
    expect(log).toEqual({
      onTheWay: at(24, 13),
      invoiceSent: at(24, 18),
      invoiceDisputed: null,
      invoicePaid: null,
    })
  })

  it('forgets a dispute once a new invoice is sent', () => {
    const disputed = row('INVOICE_DISPUTED', at(24, 18))
    const log = (sent: string) =>
      bookingLog(BOOKING, [disputed, row('INVOICE_SENT', sent)])
    expect(log(at(24, 17)).invoiceDisputed).toBe(at(24, 18))
    expect(log(at(24, 19)).invoiceDisputed).toBeNull()
  })

  it('forgets that they set off once the booking has another time', () => {
    const moved = {
      previousStart: at(23, 9),
      start: at(24, 14, 30),
      requestedByUserId: 'w1',
      confirmedAt: at(23, 9, 30),
    }
    const booking = { ...BOOKING, rescheduleHistory: [moved] }
    const log = bookingLog(booking, [row('WORKER_ON_THE_WAY', at(23, 8, 40))])
    expect(log.onTheWay).toBeNull()
  })
})

describe('how far a booking is', () => {
  const steps = (booking: Partial<typeof BOOKING>, log = NOTHING, now = NOW) =>
    bookingSteps({ ...BOOKING, ...booking }, log, now)
      ?.filter((step) => step.isReached)
      .map((step) => step.words)

  it('goes by the day, then by the invoice', () => {
    expect(steps({})).toEqual(['Booked'])
    expect(steps({}, NOTHING, Date.parse(at(24, 0, 5)))).toEqual(['Booked', 'Job day'])
    // Gone by, and no invoice yet.
    expect(steps({}, NOTHING, Date.parse(at(28, 9)))).toEqual(['Booked', 'Job day'])
    expect(steps({}, { ...NOTHING, invoiceSent: at(24, 17) })).toEqual([
      'Booked',
      'Job day',
      'Invoice sent',
    ])
    expect(
      steps({ status: 'COMPLETED' }, { ...NOTHING, invoicePaid: at(25, 9) }),
    ).toHaveLength(4)
  })

  it('says that they are on the way for as long as they can be', () => {
    const log = { ...NOTHING, onTheWay: at(23, 22) }
    expect(steps({}, log, Date.parse(at(23, 22, 30)))).toEqual(['Booked', 'On the way'])
    expect(steps({}, log, Date.parse(at(24, 1, 30)))).toEqual(['Booked', 'Job day'])
    const sent = { ...log, invoiceSent: at(23, 22, 20) }
    expect(steps({}, sent, Date.parse(at(23, 22, 30)))?.[1]).toBe('Job day')
  })

  it('marks the one it is at', () => {
    const now = bookingSteps(BOOKING, NOTHING, NOW)?.filter((step) => step.isNow)
    expect(now?.map((step) => step.words)).toEqual(['Booked'])
  })

  it('has no bar for a cancelled one, or one completed without an invoice', () => {
    expect(steps({ status: 'CANCELLED' })).toBeUndefined()
    expect(steps({ status: 'COMPLETED' })).toBeUndefined()
  })
})

describe('the facts of a booking', () => {
  /** A date in them has spaces that no line breaks at. */
  const plain = (words: string) => words.replaceAll('\u00a0', ' ')
  const facts = (...asked: Parameters<typeof bookingFacts>) =>
    bookingFacts(...asked).map(([label, words]) => [label, plain(words)])

  it('says the day of the end only when it is another', () => {
    const span = (start: string, end: string | null) =>
      plain(timeSpan(start, end, NOW))
    expect(span(at(24, 14, 30), at(24, 16, 30))).toBe('24 Dec, 14:30 → 16:30')
    expect(span(at(24, 22), at(25, 2))).toBe('24 Dec, 22:00 → 25 Dec, 02:00')
    expect(span(at(24, 14, 30), null)).toBe('24 Dec, 14:30')
  })

  it('keeps a date on one line', () => {
    expect(timeSpan(at(24, 22), at(25, 2), NOW).split(' ')).toEqual([
      '24\u00a0Dec,\u00a022:00',
      '→',
      '25\u00a0Dec,\u00a002:00',
    ])
  })

  it('names who asked, and when each thing happened', () => {
    const booking = {
      ...BOOKING,
      closedAt: at(25, 9),
      pendingRequest: {
        kind: 'RESCHEDULE',
        requestedByUserId: 'c1',
        requestedAt: at(23, 10),
        proposedSlots: [{ start: at(27, 9) }, { start: at(28, 9) }],
      },
      rescheduleHistory: [
        {
          previousStart: at(22, 10),
          start: at(24, 14, 30),
          requestedByUserId: 'w1',
          confirmedAt: at(21, 8),
        },
      ],
    }
    const log = {
      onTheWay: at(24, 14),
      invoiceSent: at(24, 17),
      invoiceDisputed: null,
      invoicePaid: at(25, 9),
    }
    expect(facts(booking, log, NAMES, NOW)).toEqual([
      ['Booked', '24 Dec, 14:30 → 16:30'],
      [
        'Pending request',
        'Reschedule to 27 Dec, 09:00 or 28 Dec, 09:00 · asked by Jordan Example, 23 Dec, 10:00',
      ],
      [
        'Rescheduled',
        '22 Dec, 10:00 → 24 Dec, 14:30 · asked by Robin Example, confirmed 21 Dec, 08:00',
      ],
      ['On the way', '24 Dec, 14:00'],
      ['Invoice sent', '24 Dec, 17:00'],
      ['Marked as paid', '25 Dec, 09:00'],
      ['Closed', '25 Dec, 09:00'],
    ])
  })

  it('says which of the two asked when their name is not known', () => {
    const asked = (requestedByUserId: string) =>
      facts(
        {
          ...BOOKING,
          pendingRequest: {
            kind: 'CANCEL',
            requestedByUserId,
            requestedAt: at(23, 10),
            proposedSlots: [],
          },
        },
        NOTHING,
        new Map(),
        NOW,
      )[1][1]
    expect(asked('w1')).toBe('Cancel · asked by the worker, 23 Dec, 10:00')
    expect(asked('c1')).toBe('Cancel · asked by the customer, 23 Dec, 10:00')
  })
})

describe('where a booking stands', () => {
  it('is amber while one of the two waits for the other', () => {
    expect(bookingState('ACTIVE')).toEqual({ words: 'Active', tone: 'plain' })
    expect(bookingState('CANCEL_REQUESTED')).toEqual({
      words: 'Cancel requested',
      tone: 'warn',
    })
    expect(bookingState('SOMETHING_NEW').words).toBe('Something new')
  })
})
