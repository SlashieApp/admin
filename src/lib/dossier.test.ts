import { describe, expect, it } from 'vitest'

import {
  activityFromDossier,
  countWords,
  timelineBody,
  timelineTitle,
  displayName,
  formatAgo,
  formatWhen,
  inWords,
  linkedWorkersFromDossier,
  moneyWords,
  ordersNewestFirst,
  shortDay,
  shortWhen,
  waitedWords,
} from './dossier'

describe('formatWhen', () => {
  it('writes the day in words and leaves the seconds out', () => {
    expect(formatWhen('2026-12-22T12:05:38.000Z')).toMatch(
      /^2[1-3] Dec 2026, \d{2}:05$/,
    )
    expect(formatWhen(null)).toBe('—')
    expect(formatWhen('soon')).toBe('soon')
  })
})

describe('formatAgo', () => {
  const now = Date.parse('2026-12-22T12:00:00.000Z')
  const ago = (value: unknown) => formatAgo(value, now)

  it('says how long ago in the largest whole unit', () => {
    expect(ago('2026-12-22T11:59:30.000Z')).toBe('just now')
    expect(ago('2026-12-22T11:59:00.000Z')).toBe('1 minute ago')
    expect(ago('2026-12-22T09:00:00.000Z')).toBe('3 hours ago')
    expect(ago('2026-12-20T13:00:00.000Z')).toBe('1 day ago')
    expect(ago('2026-11-01T12:00:00.000Z')).toBe('1 month ago')
    expect(ago('2024-12-01T12:00:00.000Z')).toBe('2 years ago')
  })

  it('never says a time that has not come yet, and says nothing without one', () => {
    expect(ago('2026-12-22T12:00:30.000Z')).toBe('just now')
    expect(ago(null)).toBe('')
    expect(ago('')).toBe('')
    expect(ago('soon')).toBe('')
  })
})

describe('shortDay', () => {
  const now = Date.parse('2026-12-22T12:00:00.000Z')
  const day = (value: unknown, weekday = false) =>
    shortDay(value, { now, weekday, timeZone: 'UTC' })

  it('leaves the year out while the day can only be this one', () => {
    expect(day('2026-12-18T09:00:00.000Z')).toBe('18 Dec')
    expect(day('2027-01-08')).toBe('8 Jan')
    expect(day('2026-12-28', true)).toBe('Mon 28 Dec')
    expect(day('2025-12-28')).toBe('28 Dec 2025')
    expect(day('2025-12-28', true)).toBe('28 Dec 2025')
  })

  it('is empty when it is not known', () => {
    expect(day(null)).toBe('')
    expect(day('')).toBe('')
    expect(day('soon')).toBe('')
  })
})

describe('shortWhen', () => {
  const now = new Date(2026, 11, 22, 12, 0).getTime()

  it('adds the time of day', () => {
    const at = new Date(2026, 11, 22, 9, 5).toISOString()
    expect(shortWhen(at, now)).toBe('22 Dec, 09:05')
  })

  it('is empty when it is not known', () => {
    expect(shortWhen(null, now)).toBe('')
    expect(shortWhen('soon', now)).toBe('')
  })
})

describe('waitedWords', () => {
  const now = new Date(2026, 11, 22, 8, 0).getTime()
  const waited = (...at: [number, number, number, number]) =>
    waitedWords(new Date(...at).toISOString(), now)

  it('counts the nights, not the hours', () => {
    expect(waited(2026, 11, 22, 1)).toBe('today')
    expect(waited(2026, 11, 21, 23)).toBe('1 day')
    expect(waited(2026, 11, 20, 9)).toBe('2 days')
    // Clocks went back on one of these nights.
    expect(waited(2026, 9, 22, 9)).toBe('61 days')
  })

  it('never says a time that has not come yet, and says nothing without one', () => {
    expect(waited(2026, 11, 23, 9)).toBe('today')
    expect(waitedWords(null, now)).toBe('')
    expect(waitedWords('soon', now)).toBe('')
  })
})

describe('moneyWords', () => {
  it('writes an amount as the website does', () => {
    expect(moneyWords(40, 'GBP')).toBe('£40')
    expect(moneyWords(1250)).toBe('£1,250')
    expect(moneyWords(12.5, 'GBP')).toBe('£12.50')
    expect(moneyWords(null)).toBe('—')
    expect(moneyWords(40, 'nope')).toBe('nope 40')
  })
})

describe('inWords', () => {
  it('turns an API value into words', () => {
    expect(inWords('CANCEL_REQUESTED')).toBe('Cancel requested')
    expect(inWords('OPEN')).toBe('Open')
    expect(inWords(null)).toBe('')
  })
})

describe('countWords', () => {
  it('counts one and many', () => {
    expect(countWords(1, 'task')).toBe('1 task')
    expect(countWords(0, 'task')).toBe('0 tasks')
    expect(countWords(1250, 'task')).toBe('1,250 tasks')
    expect(countWords(1, 'person', 'people')).toBe('1 person')
    expect(countWords(17, 'person', 'people')).toBe('17 people')
  })
})

describe('linkedWorkersFromDossier', () => {
  it('prefers dossier.workers then unique quote/order workers', () => {
    const rows = linkedWorkersFromDossier({
      workers: [{ id: 'w1', userId: 'u2', profile: { name: 'Pat' } }],
      quotes: [
        {
          id: 'q1',
          worker: {
            id: 'u2',
            email: 'pat@x.com',
            worker: { id: 'w1', profile: { name: 'Pat' } },
          },
        },
        {
          id: 'q2',
          worker: {
            id: 'u3',
            email: 'sam@x.com',
            worker: { id: 'w2', legalName: 'Sam Pro' },
          },
        },
      ],
      orders: [
        {
          id: 'o1',
          worker: { id: 'w2', legalName: 'Sam Pro' },
        },
      ],
    })

    expect(rows.map((row) => row.id)).toEqual(['w1', 'w2'])
    expect(rows[0]?.href).toBe('/users/u2')
    expect(rows[1]?.href).toBe('/users/u3')
  })

  it('falls back to quote user when no worker profile exists', () => {
    const rows = linkedWorkersFromDossier({
      quotes: [
        {
          id: 'q1',
          worker: { id: 'u9', email: 'solo@x.com', profile: { name: 'Solo' } },
        },
      ],
    })
    expect(rows).toEqual([
      {
        id: 'u9',
        userId: 'u9',
        label: 'Solo',
        email: 'solo@x.com',
        href: '/users/u9',
      },
    ])
  })
})

describe('activityFromDossier', () => {
  it('maps FLASH and TIMELINE rows newest first', () => {
    const rows = activityFromDossier([
      {
        source: 'FLASH',
        type: 'QUOTE_RECEIVED',
        title: 'New quote',
        body: '£80',
        visibleToUserIds: ['u1'],
        createdAt: '2026-09-14T12:00:00.000Z',
      },
      {
        source: 'TIMELINE',
        type: 'TASK_UPDATED',
        title: 'TASK_UPDATED',
        body: '{"fields":["BUDGET","DATETIME"]}',
        actorUserId: 'u1',
        createdAt: '2026-09-14T13:00:00.000Z',
      },
    ])
    expect(rows).toEqual([
      {
        id: 'timeline-TASK_UPDATED-2026-09-14T13:00:00.000Z-1',
        title: 'Task updated',
        body: 'Changed: budget, datetime · Actor: u1',
        at: '2026-09-14T13:00:00.000Z',
        kind: 'timeline',
      },
      {
        id: 'flash-QUOTE_RECEIVED-2026-09-14T12:00:00.000Z-0',
        title: 'New quote',
        body: '£80 · Visible to: u1',
        at: '2026-09-14T12:00:00.000Z',
        kind: 'flash',
      },
    ])
  })
})

describe('timeline labels', () => {
  it('turns event types and data into words', () => {
    expect(timelineTitle('RESCHEDULE_WITHDRAWN')).toBe('Reschedule withdrawn')
    expect(timelineTitle(null)).toBe('Activity')
    expect(timelineBody('{"fields":["CONTACT_METHOD"]}')).toBe('Changed: contact method')
    expect(timelineBody('{}')).toBe('{}')
    expect(timelineBody('not json')).toBe('not json')
    expect(timelineBody(null)).toBe('')
  })

  it('turns a suspension reason into words', () => {
    expect(timelineBody('{"reason":"SLASHIE"}')).toBe('Reason: suspended by Slashie')
    expect(timelineBody('{"reason":"POSTER_SUSPENDED"}')).toBe(
      "Reason: poster's account suspended",
    )
    // A reason the panel does not know yet still reads as words, not JSON.
    expect(timelineBody('{"reason":"SOMETHING_NEW"}')).toBe('Reason: something new')
    // Not a string reason: shown as sent.
    expect(timelineBody('{"reason":7}')).toBe('{"reason":7}')
  })

  it('keeps the changed fields when a row carries both', () => {
    expect(timelineBody('{"fields":["TITLE"],"reason":"SLASHIE"}')).toBe(
      'Changed: title · Reason: suspended by Slashie',
    )
  })
})

describe('activityFromDossier on the way rows (BE-180)', () => {
  it("shows the API's own words, with the time the customer was told", () => {
    const [row] = activityFromDossier([
      {
        source: 'FLASH',
        type: 'WORKER_ON_THE_WAY',
        title: 'On the way',
        body: 'The worker is on the way to "Put up a shelf". Due about 13:40.',
        visibleToUserIds: ['c1', 'w1'],
        createdAt: '2026-12-23T13:22:00.000Z',
      },
    ])
    expect([row.title, row.body]).toEqual([
      'On the way',
      'The worker is on the way to "Put up a shelf". Due about 13:40. · Visible to: c1, w1',
    ])
  })

  it('reads as words when only the activity log has it', () => {
    const [row] = activityFromDossier([
      {
        source: 'TIMELINE',
        type: 'WORKER_ON_THE_WAY',
        title: 'WORKER_ON_THE_WAY',
        body: null,
        actorUserId: 'w1',
        createdAt: '2026-12-23T13:22:00.000Z',
      },
    ])
    expect([row.title, row.body]).toEqual(['Worker on the way', 'Actor: w1'])
  })
})

describe('activityFromDossier suspension and reopen rows (BE-108)', () => {
  it('reads suspended, unsuspended and reopened timeline rows', () => {
    const rows = activityFromDossier([
      {
        source: 'TIMELINE',
        type: 'TASK_SUSPENDED',
        title: 'TASK_SUSPENDED',
        body: '{"reason":"SLASHIE"}',
        actorUserId: 'admin1',
        createdAt: '2026-10-01T09:00:00.000Z',
      },
      {
        source: 'TIMELINE',
        type: 'TASK_SUSPENDED',
        body: '{"reason":"POSTER_SUSPENDED"}',
        createdAt: '2026-10-02T09:00:00.000Z',
      },
      {
        source: 'TIMELINE',
        type: 'TASK_UNSUSPENDED',
        body: '{"reason":"SLASHIE"}',
        actorUserId: 'admin1',
        createdAt: '2026-10-03T09:00:00.000Z',
      },
      {
        source: 'TIMELINE',
        type: 'TASK_REOPENED',
        body: '{}',
        actorUserId: 'u1',
        createdAt: '2026-10-04T09:00:00.000Z',
      },
    ])
    expect(rows.map((row) => [row.title, row.body])).toEqual([
      ['Task reopened', '{} · Actor: u1'],
      ['Task unsuspended', 'Reason: suspended by Slashie · Actor: admin1'],
      ['Task suspended', "Reason: poster's account suspended"],
      ['Task suspended', 'Reason: suspended by Slashie · Actor: admin1'],
    ])
  })

  it('reads the TASK_CANCELLED and TASK_REOPENED flashes, with or without a title', () => {
    const rows = activityFromDossier([
      {
        source: 'FLASH',
        type: 'TASK_CANCELLED',
        title: 'Task cancelled',
        body: 'The owner cancelled the task.',
        visibleToUserIds: ['w1'],
        createdAt: '2026-10-05T09:00:00.000Z',
      },
      {
        source: 'FLASH',
        type: 'TASK_REOPENED',
        title: null,
        body: null,
        visibleToUserIds: ['w1', 'w2'],
        createdAt: '2026-10-06T09:00:00.000Z',
      },
    ])
    expect(rows.map((row) => [row.kind, row.title, row.body])).toEqual([
      ['flash', 'Task reopened', 'Visible to: w1, w2'],
      ['flash', 'Task cancelled', 'The owner cancelled the task. · Visible to: w1'],
    ])
  })
})

describe('orders after a reopen', () => {
  it('lists the newest order first and keeps both', () => {
    const orders = [
      { id: 'old', status: 'CANCELLED', createdAt: '2026-09-01T10:00:00.000Z' },
      { id: 'new', status: 'ACTIVE', createdAt: '2026-09-20T10:00:00.000Z' },
    ]
    expect(ordersNewestFirst(orders).map((order) => order.id)).toEqual(['new', 'old'])
    // The input is left alone.
    expect(orders.map((order) => order.id)).toEqual(['old', 'new'])
    expect(ordersNewestFirst(null)).toEqual([])
    expect(ordersNewestFirst([])).toEqual([])
  })

  it('keeps the API order when created times tie or are missing', () => {
    const orders = [
      { id: 'a', createdAt: null },
      { id: 'b', createdAt: null },
    ]
    expect(ordersNewestFirst(orders).map((order) => order.id)).toEqual(['a', 'b'])
  })

  it('links one worker once when both orders are theirs', () => {
    const rows = linkedWorkersFromDossier({
      orders: [
        { id: 'new', workerUserId: 'u7' },
        { id: 'old', workerUserId: 'u7' },
        { id: 'older', workerUserId: 'u8' },
      ],
    })
    expect(rows.map((row) => row.id)).toEqual(['u7', 'u8'])
  })
})

describe('displayName', () => {
  it('prefers profile name then legal name then email then id', () => {
    expect(displayName({ profile: { name: 'Alex' }, email: 'a@x.com' })).toBe(
      'Alex',
    )
    expect(displayName({ legalName: 'Pat Pro', id: 'w1' })).toBe('Pat Pro')
    expect(displayName({ email: 'a@x.com', id: 'u1' })).toBe('a@x.com')
    expect(displayName({ id: 'x' })).toBe('x')
  })
})
