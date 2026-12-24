import { describe, expect, it } from 'vitest'

import {
  ADMIN_OPS_RANGES,
  changeWords,
  comparedWith,
  parseAdminOpsRange,
  periodDays,
  periodPath,
  rangeToHogqlWhere,
  type AdminOpsRange,
} from './opsRange'

describe('parseAdminOpsRange', () => {
  it('defaults to last 7 days for the weekly report', () => {
    expect(parseAdminOpsRange(null)).toBe('LAST_7_DAYS')
    expect(parseAdminOpsRange('nope')).toBe('LAST_7_DAYS')
  })

  it('accepts month windows', () => {
    expect(parseAdminOpsRange('LAST_30_DAYS')).toBe('LAST_30_DAYS')
    expect(parseAdminOpsRange('THIS_MONTH')).toBe('THIS_MONTH')
    expect(parseAdminOpsRange('LAST_MONTH')).toBe('LAST_MONTH')
  })
})

describe('rangeToHogqlWhere', () => {
  it('uses a rolling window or calendar month', () => {
    expect(rangeToHogqlWhere('LAST_7_DAYS')).toContain('INTERVAL 7 DAY')
    expect(rangeToHogqlWhere('LAST_30_DAYS')).toContain('INTERVAL 30 DAY')
    expect(rangeToHogqlWhere('THIS_MONTH')).toContain('toStartOfMonth')
    expect(rangeToHogqlWhere('LAST_MONTH')).toContain('INTERVAL 1 MONTH')
  })
})

describe('periodPath', () => {
  it('keeps the period in the address, and leaves out the first one', () => {
    for (const { value } of ADMIN_OPS_RANGES) {
      const { pathname, searchParams } = new URL(periodPath(value), 'https://x')
      expect(pathname).toBe('/dashboard')
      expect(parseAdminOpsRange(searchParams.get('range'))).toBe(value)
    }
    expect(periodPath('LAST_7_DAYS')).toBe('/dashboard')
  })
})

describe('periodDays', () => {
  const days = (range: AdminOpsRange, today: string) =>
    periodDays(range, today).map(({ day, before }) => [day, before])

  it('ends a rolling period today, and compares with as many days before it', () => {
    const week = days('LAST_7_DAYS', '2026-12-23')
    expect(week).toHaveLength(7)
    expect(week[0]).toEqual(['2026-12-17', '2026-12-10'])
    expect(week.at(-1)).toEqual(['2026-12-23', '2026-12-16'])
    const month = days('LAST_30_DAYS', '2026-12-23')
    expect(month).toHaveLength(30)
    expect(month[0]).toEqual(['2026-11-24', '2026-10-25'])
    expect(month.at(-1)).toEqual(['2026-12-23', '2026-11-23'])
  })

  it('compares a month with the same days of the month before', () => {
    expect(days('THIS_MONTH', '2026-12-01')).toEqual([
      ['2026-12-01', '2026-11-01'],
    ])
    const month = days('LAST_MONTH', '2026-12-23')
    expect(month).toHaveLength(30)
    expect(month[0]).toEqual(['2026-11-01', '2026-10-01'])
    expect(month.at(-1)).toEqual(['2026-11-30', '2026-10-30'])
  })

  it('goes over the end of a year', () => {
    expect(days('LAST_MONTH', '2027-01-05')[0]).toEqual([
      '2026-12-01',
      '2026-11-01',
    ])
    expect(days('THIS_MONTH', '2027-01-02')).toEqual([
      ['2027-01-01', '2026-12-01'],
      ['2027-01-02', '2026-12-02'],
    ])
  })

  it('knows which days the month before did not have', () => {
    expect(days('THIS_MONTH', '2026-12-31').at(-1)).toEqual(['2026-12-31', null])
    expect(days('THIS_MONTH', '2027-03-31').slice(-4)).toEqual([
      ['2027-03-28', '2027-02-28'],
      ['2027-03-29', null],
      ['2027-03-30', null],
      ['2027-03-31', null],
    ])
  })
})

describe('changeWords', () => {
  it('says which way and from what, so colour is never the only sign', () => {
    expect(changeWords({ current: 12, previous: 8 })).toBe('Up 50%, was 8')
    expect(changeWords({ current: 2, previous: 3 })).toBe('Down 33%, was 3')
    expect(changeWords({ current: 3, previous: 3 })).toBe('Same as before')
  })

  it('has no percent when there was nothing before', () => {
    expect(changeWords({ current: 4, previous: 0 })).toBe('None before')
    expect(changeWords({ current: 0, previous: 0 })).toBe('Same as before')
  })

  it('stays true for a small change, and easy to read for a big one', () => {
    expect(changeWords({ current: 1001, previous: 1000 })).toBe(
      'Up less than 1%, was 1,000',
    )
    expect(changeWords({ current: 25, previous: 1 })).toBe('Up 2,400%, was 1')
    expect(changeWords({ current: 0, previous: 12 })).toBe('Down 100%, was 12')
  })
})

describe('comparedWith', () => {
  it('names the period before, for every range', () => {
    expect(ADMIN_OPS_RANGES.map((row) => comparedWith(row.value))).toEqual([
      'the 7 days before',
      'the 30 days before',
      'the same part of last month',
      'the month before',
    ])
  })
})
