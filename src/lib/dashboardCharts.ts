import { shortDay } from '@/lib/dossier'
import { changeWords } from '@/lib/opsRange'
import { TASK_STATUSES, taskListPath, taskStatusLabel } from '@/lib/taskList'
import { userListPath } from '@/lib/userList'
import { shiftDay } from '@/lib/workingDays'
import type { AdminOpsSummaryQuery } from '@codegen/schema'

type Ops = AdminOpsSummaryQuery['adminOpsSummary']

/** People first, then a job from its post to its end, in the order it happens. */
const PERIOD_NUMBERS = [
  ['newUsers', 'New users'],
  ['workersRegistered', 'New workers'],
  ['tasksCreated', 'Tasks posted'],
  ['quotesSent', 'Quotes sent'],
  ['quotesAccepted', 'Quotes accepted'],
  ['ordersOpened', 'Bookings made'],
  ['jobsCompleted', 'Jobs completed'],
  ['reportsSubmitted', 'Reports sent'],
] as const

/** A number of the period, and how it moved since the one before. */
export type PeriodNumber = {
  label: string
  /** Null while it is not known. */
  value: number | null
  /** "Up 50%, was 8". */
  change: string
  way: 'up' | 'down' | 'same'
  /** Whether that is good news. More reports are not. */
  tone: 'good' | 'bad' | null
}

export function periodNumbers(ops: Ops | null): PeriodNumber[] {
  return PERIOD_NUMBERS.map(([key, label]) => {
    const count = ops?.[key]
    if (!count) return { label, value: null, change: '', way: 'same', tone: null }
    const { current, previous } = count
    const isMore = current > previous
    const isGood = isMore === (key !== 'reportsSubmitted')
    return {
      label,
      value: current,
      change: changeWords(count),
      way: current === previous ? 'same' : isMore ? 'up' : 'down',
      tone: current === previous ? null : isGood ? 'good' : 'bad',
    }
  })
}

/** How many there are now. It links to the list that shows the very same ones. */
export type CountNow = {
  label: string
  /** Null while it is not known. */
  count: number | null
  href: string | null
}

export function countsNow(ops: Ops | null): CountNow[] {
  const tasks = new Map<string, number>(
    ops?.tasksByStatus.map(({ status, count }) => [status, count]),
  )
  return [
    ...TASK_STATUSES.map((status) => ({
      label: `${taskStatusLabel(status)} tasks`,
      count: ops ? (tasks.get(status) ?? 0) : null,
      href: taskListPath({ status }),
    })),
    {
      label: 'Suspended by Slashie',
      count: ops?.hiddenTasks ?? null,
      // The list can only show the tasks suspended for any reason.
      href: null,
    },
    {
      label: 'Disabled accounts',
      count: ops?.disabledUsers ?? null,
      href: userListPath({ disabled: 'yes' }),
    },
  ]
}

/** The people on the website on one day, and on the day it is compared with. */
export type VisitDay = {
  day: string
  users: number
  /** Null where the month before was shorter. */
  before?: { day: string; users: number } | null
}

/** "23 Dec" for `2026-12-23`, wherever it is read. */
export function dayName(day: string): string {
  return shortDay(day, { timeZone: 'UTC' })
}

/** "41 people" and "so far today, 27 on 16 Dec". */
export function visitWords(
  { day, users, before }: VisitDay,
  today: string,
): { count: string; rest: string } {
  const when = day === today ? 'so far today' : `on ${dayName(day)}`
  const then = before
    ? `${before.users.toLocaleString('en-GB')} on ${dayName(before.day)}`
    : `there was no ${dayBefore(day)}`
  return {
    count: `${users.toLocaleString('en-GB')} ${users === 1 ? 'person' : 'people'}`,
    rest: `${when}, ${then}`,
  }
}

/** "31 Nov" for 31 December: the day its month before did not have. */
function dayBefore(day: string): string {
  const [, month] = dayName(shiftDay(`${day.slice(0, 7)}-01`, -1)).split(' ')
  return `${Number(day.slice(8))} ${month}`
}

/** Round numbers from 0 to the first one that is not under `most`. */
export function axisTicks(most: number): number[] {
  // People are whole, so the smallest step is 1.
  const least = Math.max(1, most / 3)
  const power = 10 ** Math.floor(Math.log10(least))
  const step = [1, 2, 5, 10]
    .map((times) => times * power)
    .find((size) => size >= least)!
  const steps = Math.max(1, Math.ceil(most / step))
  return Array.from({ length: steps + 1 }, (_, index) => index * step)
}

/** Which days are named under a chart with `room` for so many names. The last is one. */
export function namedDays(count: number, room: number): number[] {
  const every = Math.ceil(count / Math.max(2, room))
  return Array.from({ length: count }, (_, index) => index).filter(
    (index) => (count - 1 - index) % every === 0,
  )
}
