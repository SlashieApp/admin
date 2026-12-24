import { describe, expect, it } from 'vitest'

import {
  axisTicks,
  countsNow,
  namedDays,
  periodNumbers,
  visitWords,
} from './dashboardCharts'
import { parseTaskListFilters } from './taskList'
import { parseUserListFilters } from './userList'

type Ops = NonNullable<Parameters<typeof periodNumbers>[0]>

const same = { current: 3, previous: 3 }
const ops = {
  newUsers: { current: 12, previous: 8 },
  workersRegistered: same,
  tasksCreated: { current: 9, previous: 11 },
  quotesSent: same,
  quotesAccepted: same,
  ordersOpened: same,
  jobsCompleted: { current: 2, previous: 0 },
  reportsSubmitted: { current: 2, previous: 1 },
  hiddenTasks: 1,
  disabledUsers: 4,
  tasksByStatus: [
    { status: 'OPEN', count: 9 },
    { status: 'AWARDED', count: 2 },
    { status: 'DRAFT', count: 5 },
    { status: 'CANCELLED', count: 0 },
  ],
} as unknown as Ops

describe('periodNumbers', () => {
  it('says each number, and in words how it moved', () => {
    const numbers = periodNumbers(ops)
    expect(numbers).toHaveLength(8)
    expect(numbers[0]).toEqual({
      label: 'New users',
      value: 12,
      change: 'Up 50%, was 8',
      way: 'up',
      tone: 'good',
    })
    expect(numbers[1]).toMatchObject({ way: 'same', tone: null })
    expect(numbers[2]).toMatchObject({ way: 'down', tone: 'bad' })
  })

  it('goes up from nothing, which has no percent', () => {
    expect(periodNumbers(ops)[6]).toMatchObject({
      label: 'Jobs completed',
      change: 'None before',
      way: 'up',
      tone: 'good',
    })
  })

  it('does not call more reports good news', () => {
    expect(periodNumbers(ops)[7]).toMatchObject({ way: 'up', tone: 'bad' })
    const fewer = { ...ops, reportsSubmitted: { current: 0, previous: 1 } }
    expect(periodNumbers(fewer as Ops)[7]).toMatchObject({
      way: 'down',
      tone: 'good',
    })
  })

  it('has the names before it has the numbers, and never a 0 for one', () => {
    const waiting = periodNumbers(null)
    expect(waiting.map(({ label }) => label)).toEqual(
      periodNumbers(ops).map(({ label }) => label),
    )
    expect(waiting.every(({ value }) => value === null)).toBe(true)
  })
})

describe('countsNow', () => {
  it('counts the tasks of each status in the words the website uses', () => {
    expect(countsNow(ops).map(({ label, count }) => [label, count])).toEqual([
      ['Draft tasks', 5],
      ['Open tasks', 9],
      ['Booked tasks', 2],
      ['Cancelled tasks', 0],
      ['Suspended by Slashie', 1],
      ['Disabled accounts', 4],
    ])
  })

  it('links to the list that shows the very same ones, or to none', () => {
    const links = countsNow(ops).map(({ href }) => href)
    const asked = (href: string | null) =>
      new URL(href ?? '', 'https://x').searchParams
    const nothing = new URLSearchParams()
    expect(links[4]).toBeNull()
    expect(parseTaskListFilters(asked(links[2]))).toEqual({
      ...parseTaskListFilters(nothing),
      status: 'AWARDED',
    })
    expect(parseUserListFilters(asked(links[5]))).toEqual({
      ...parseUserListFilters(nothing),
      disabled: 'yes',
    })
  })

  it('does not know them before they are loaded', () => {
    expect(countsNow(null).every(({ count }) => count === null)).toBe(true)
  })
})

describe('visitWords', () => {
  const day = (day: string, users: number) => ({ day, users })

  it('says what is counted, and with which day it is compared', () => {
    expect(
      visitWords(
        { ...day('2026-12-18', 31), before: day('2026-12-11', 1027) },
        '2026-12-23',
      ),
    ).toEqual({ count: '31 people', rest: 'on 18 Dec, 1,027 on 11 Dec' })
  })

  it('says that today is not over', () => {
    expect(
      visitWords(
        { ...day('2026-12-23', 1), before: day('2026-12-16', 0) },
        '2026-12-23',
      ),
    ).toEqual({ count: '1 person', rest: 'so far today, 0 on 16 Dec' })
  })

  it('never says 0 for a day that never was', () => {
    const words = (at: string) =>
      visitWords({ ...day(at, 5), before: null }, '2027-04-01').rest
    expect(words('2026-12-31')).toBe('on 31 Dec, there was no 31 Nov')
    expect(words('2027-03-29')).toBe('on 29 Mar, there was no 29 Feb')
  })
})

describe('axisTicks', () => {
  it.each([
    [0, [0, 1]],
    [1, [0, 1]],
    [4, [0, 2, 4]],
    [45, [0, 20, 40, 60]],
    [100, [0, 50, 100]],
    [1000, [0, 500, 1000]],
    [3000, [0, 1000, 2000, 3000]],
  ])('has round steps up to %i', (most, ticks) => {
    expect(axisTicks(most)).toEqual(ticks)
  })

  it('is never lower than the highest day, and has few lines', () => {
    for (let most = 0; most < 5000; most += 1) {
      const ticks = axisTicks(most)
      expect(ticks.at(-1)).toBeGreaterThanOrEqual(most)
      expect(ticks.length).toBeLessThanOrEqual(4)
      expect(ticks.every(Number.isInteger)).toBe(true)
    }
  })
})

describe('namedDays', () => {
  it('names every day where there is room, and always the last', () => {
    expect(namedDays(7, 8)).toEqual([0, 1, 2, 3, 4, 5, 6])
    expect(namedDays(7, 4)).toEqual([0, 2, 4, 6])
    expect(namedDays(30, 4)).toEqual([5, 13, 21, 29])
    expect(namedDays(1, 4)).toEqual([0])
  })

  it('keeps to the room there is', () => {
    for (let count = 1; count <= 31; count += 1) {
      for (let room = 0; room <= 12; room += 1) {
        const named = namedDays(count, room)
        expect(named.length).toBeLessThanOrEqual(Math.max(2, room))
        expect(named.at(-1)).toBe(count - 1)
      }
    }
  })
})
