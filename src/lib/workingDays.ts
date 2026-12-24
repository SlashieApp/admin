/**
 * Working days in London: Monday to Friday, without the bank holidays of
 * England and Wales. They are worked out and not kept as a list, so nobody has
 * to add the next year. A holiday that is moved or added for one year only, such
 * as for a coronation, is not known here: something can then be due a day off.
 *
 * A day is written as `2026-12-23`, so two of them compare as text.
 */

const DAY_MS = 86_400_000

const LONDON_DAY = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/London',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

/** The day it was in London at this time. Empty when the time is not known. */
export function londonDay(value: unknown): string {
  if (value == null || value === '') return ''
  const date = new Date(typeof value === 'number' ? value : String(value))
  if (Number.isNaN(date.getTime())) return ''
  const parts = LONDON_DAY.formatToParts(date)
  const part = (type: string) => parts.find((one) => one.type === type)?.value
  return `${part('year')}-${part('month')}-${part('day')}`
}

export function londonToday(): string {
  return londonDay(new Date())
}

/** `count` calendar days later, or earlier. */
export function shiftDay(day: string, count: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + count * DAY_MS)
    .toISOString()
    .slice(0, 10)
}

/** How many calendar days lie between two days. */
export function daysBetween(first: string, last: string): number {
  return (
    (Date.parse(`${last}T00:00:00Z`) - Date.parse(`${first}T00:00:00Z`)) /
    DAY_MS
  )
}

export function isWorkingDay(day: string): boolean {
  return !isWeekend(day) && !bankHolidays(Number(day.slice(0, 4))).has(day)
}

/** The working day that comes `count` working days after `day`. */
export function addWorkingDays(day: string, count: number): string {
  let at = day
  let left = count
  while (left > 0) {
    at = shiftDay(at, 1)
    if (isWorkingDay(at)) left -= 1
  }
  return at
}

/** 0 for Sunday, 6 for Saturday. */
function weekday(day: string): number {
  return new Date(`${day}T00:00:00Z`).getUTCDay()
}

function isWeekend(day: string): boolean {
  return weekday(day) % 6 === 0
}

const holidaysOf = new Map<number, ReadonlySet<string>>()

function bankHolidays(year: number): ReadonlySet<string> {
  const known = holidaysOf.get(year)
  if (known) return known

  const easter = easterSunday(year)
  const days = new Set([
    shiftDay(easter, -2),
    shiftDay(easter, 1),
    // The first and the last Monday of May, and the last one of August.
    mondayFrom(`${year}-05-01`),
    mondayFrom(`${year}-05-25`),
    mondayFrom(`${year}-08-25`),
  ])
  // One that falls on a weekend moves to the next day that is free.
  for (const day of [`${year}-01-01`, `${year}-12-25`, `${year}-12-26`]) {
    let free = day
    while (isWeekend(free) || days.has(free)) free = shiftDay(free, 1)
    days.add(free)
  }
  holidaysOf.set(year, days)
  return days
}

/** The first Monday on or after a day. */
function mondayFrom(day: string): string {
  return shiftDay(day, (8 - weekday(day)) % 7)
}

/** Meeus, Jones and Butcher's method, for the Gregorian calendar. */
function easterSunday(year: number): string {
  const a = year % 19
  const b = Math.floor(year / 100)
  const c = year % 100
  const d = Math.floor(b / 4)
  const e = b % 4
  const f = Math.floor((b + 8) / 25)
  const g = Math.floor((b - f + 1) / 3)
  const h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4)
  const k = c % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const month = Math.floor((h + l - 7 * m + 114) / 31)
  const day = ((h + l - 7 * m + 114) % 31) + 1
  const two = (value: number) => String(value).padStart(2, '0')
  return `${year}-${two(month)}-${two(day)}`
}
