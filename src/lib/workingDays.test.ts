import { describe, expect, it } from 'vitest'

import {
  addWorkingDays,
  daysBetween,
  isWorkingDay,
  londonDay,
  shiftDay,
} from './workingDays'

/** The days off of a year that are not a Saturday or a Sunday. */
function daysOff(year: number): string[] {
  const found: string[] = []
  for (let day = `${year}-01-01`; day < `${year + 1}`; day = shiftDay(day, 1)) {
    const isWeekend = new Date(`${day}T00:00:00Z`).getUTCDay() % 6 === 0
    if (!isWeekend && !isWorkingDay(day)) found.push(day.slice(5))
  }
  return found
}

describe('bank holidays', () => {
  // As gov.uk lists them for England and Wales.
  it.each([
    [2025, ['01-01', '04-18', '04-21', '05-05', '05-26', '08-25', '12-25', '12-26']],
    [2026, ['01-01', '04-03', '04-06', '05-04', '05-25', '08-31', '12-25', '12-28']],
    [2027, ['01-01', '03-26', '03-29', '05-03', '05-31', '08-30', '12-27', '12-28']],
    [2028, ['01-03', '04-14', '04-17', '05-01', '05-29', '08-28', '12-25', '12-26']],
    [2029, ['01-01', '03-30', '04-02', '05-07', '05-28', '08-27', '12-25', '12-26']],
  ])('%i', (year, days) => {
    expect(daysOff(year)).toEqual(days)
  })

  it('gives Christmas Day on a Sunday the day after Boxing Day', () => {
    expect(daysOff(2033).slice(-2)).toEqual(['12-26', '12-27'])
  })
})

describe('addWorkingDays', () => {
  it('counts from the next day on', () => {
    expect(addWorkingDays('2026-12-15', 1)).toBe('2026-12-16')
    expect(addWorkingDays('2026-12-15', 0)).toBe('2026-12-15')
  })

  it('leaves weekends and holidays out', () => {
    // Christmas Day is a Friday, and Boxing Day moves to the Monday.
    expect(addWorkingDays('2026-12-24', 1)).toBe('2026-12-29')
    expect(addWorkingDays('2026-12-23', 2)).toBe('2026-12-29')
    // Over New Year's Day too.
    expect(addWorkingDays('2026-12-23', 10)).toBe('2027-01-11')
  })

  it('counts something sent on a Saturday from the Monday', () => {
    expect(addWorkingDays('2026-12-12', 1)).toBe('2026-12-14')
  })
})

describe('daysBetween', () => {
  it('counts over the change of the clocks and the end of a year', () => {
    expect(daysBetween('2026-12-23', '2026-12-23')).toBe(0)
    expect(daysBetween('2026-03-28', '2026-03-30')).toBe(2)
    expect(daysBetween('2026-11-01', '2027-01-31')).toBe(91)
  })
})

describe('londonDay', () => {
  it('is the day in London, whatever the hour is elsewhere', () => {
    // An hour ahead of UTC in summer.
    expect(londonDay('2026-07-01T23:30:00.000Z')).toBe('2026-07-02')
    expect(londonDay('2026-12-01T23:30:00.000Z')).toBe('2026-12-01')
    expect(londonDay(Date.UTC(2026, 11, 23, 9))).toBe('2026-12-23')
  })

  it('is empty for a time that is not known', () => {
    expect(londonDay(null)).toBe('')
    expect(londonDay('')).toBe('')
    expect(londonDay('soon')).toBe('')
  })
})
