import { describe, expect, it } from 'vitest'

import {
  ADMIN_OPS_RANGES,
  changeWords,
  comparedWith,
  parseAdminOpsRange,
  rangeToHogqlWhere,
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

describe('changeWords', () => {
  it('says which way and from what, so colour is never the only sign', () => {
    expect(changeWords({ current: 12, previous: 8, percentChange: 50 })).toBe(
      'Up 50%, was 8',
    )
    expect(
      changeWords({ current: 2, previous: 3, percentChange: -33.333 }),
    ).toBe('Down 33.3%, was 3')
    expect(changeWords({ current: 3, previous: 3, percentChange: 0 })).toBe(
      'Same as before',
    )
  })

  it('has no percent when there was nothing before', () => {
    expect(changeWords({ current: 4, previous: 0, percentChange: null })).toBe(
      'None before',
    )
    expect(changeWords({ current: 0, previous: 0, percentChange: 0 })).toBe(
      'Same as before',
    )
  })

  it('works the percent out itself when the API leaves it out', () => {
    expect(changeWords({ current: 15, previous: 10 })).toBe('Up 50%, was 10')
  })

  it('says nothing when there is no period before', () => {
    expect(changeWords({ current: 4, previous: null })).toBe('')
    expect(changeWords({ current: 4 })).toBe('')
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
