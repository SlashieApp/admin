import { shiftDay } from '@/lib/workingDays'

export type AdminOpsRange =
  | 'LAST_7_DAYS'
  | 'LAST_30_DAYS'
  | 'THIS_MONTH'
  | 'LAST_MONTH'

export const ADMIN_OPS_RANGES: { value: AdminOpsRange; label: string }[] = [
  { value: 'LAST_7_DAYS', label: 'Last 7 days' },
  { value: 'LAST_30_DAYS', label: 'Last 30 days' },
  { value: 'THIS_MONTH', label: 'This month' },
  { value: 'LAST_MONTH', label: 'Last month' },
]

export function parseAdminOpsRange(
  value: string | null | undefined,
): AdminOpsRange {
  if (
    value === 'LAST_30_DAYS' ||
    value === 'THIS_MONTH' ||
    value === 'LAST_MONTH' ||
    value === 'LAST_7_DAYS'
  ) {
    return value
  }
  return 'LAST_7_DAYS'
}

export function periodLabel(range: AdminOpsRange): string {
  return ADMIN_OPS_RANGES.find(({ value }) => value === range)?.label ?? ''
}

/** Home with the numbers of this period. It opens with the first. */
export function periodPath(range: AdminOpsRange): string {
  return range === 'LAST_7_DAYS' ? '/dashboard' : `/dashboard?range=${range}`
}

/** A day of a period, and the day it is compared with. */
export type PeriodDay = {
  day: string
  /** Null where the month before was shorter. */
  before: string | null
}

/** The days of a period, oldest first. Today is one of them until it is over. */
export function periodDays(range: AdminOpsRange, today: string): PeriodDay[] {
  if (range === 'LAST_7_DAYS' || range === 'LAST_30_DAYS') {
    const count = range === 'LAST_7_DAYS' ? 7 : 30
    return Array.from({ length: count }, (_, index) => {
      const day = shiftDay(today, index + 1 - count)
      return { day, before: shiftDay(day, -count) }
    })
  }
  const end =
    range === 'THIS_MONTH' ? today : shiftDay(`${today.slice(0, 7)}-01`, -1)
  const month = end.slice(0, 7)
  const monthBefore = shiftDay(`${month}-01`, -1)
  return Array.from({ length: Number(end.slice(8)) }, (_, index) => {
    const date = String(index + 1).padStart(2, '0')
    const before = `${monthBefore.slice(0, 7)}-${date}`
    return {
      day: `${month}-${date}`,
      before: before <= monthBefore ? before : null,
    }
  })
}

export function rangeToHogqlWhere(range: AdminOpsRange): string {
  switch (range) {
    case 'LAST_30_DAYS':
      return 'timestamp >= now() - INTERVAL 30 DAY'
    case 'THIS_MONTH':
      return 'timestamp >= toStartOfMonth(now())'
    case 'LAST_MONTH':
      return 'timestamp >= toStartOfMonth(now() - INTERVAL 1 MONTH) AND timestamp < toStartOfMonth(now())'
    default:
      return 'timestamp >= now() - INTERVAL 7 DAY'
  }
}

/** The period each range is compared with (`resolveAdminOpsWindow` in the API). */
export function comparedWith(range: AdminOpsRange): string {
  switch (range) {
    case 'LAST_30_DAYS':
      return 'the 30 days before'
    case 'THIS_MONTH':
      return 'the same part of last month'
    case 'LAST_MONTH':
      return 'the month before'
    default:
      return 'the 7 days before'
  }
}

/** "Up 50%, was 8". The direction is in words, never in colour alone. */
export function changeWords({
  current,
  previous,
}: {
  current: number
  previous: number
}): string {
  if (current === previous) return 'Same as before'
  if (previous === 0) return 'None before'
  const percent = Math.round((Math.abs(current - previous) / previous) * 100)
  const by = percent === 0 ? 'less than 1' : percent.toLocaleString('en-GB')
  const way = current > previous ? 'Up' : 'Down'
  return `${way} ${by}%, was ${previous.toLocaleString('en-GB')}`
}
