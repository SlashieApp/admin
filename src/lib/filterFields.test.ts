import { describe, expect, it } from 'vitest'

import {
  dayRange,
  fieldError,
  fieldReader,
  filterOn,
  filterWords,
  rangeWords,
  waitsForPause,
} from './filterFields'

describe('waitsForPause', () => {
  it('waits for typing, and not for a menu or a tick box', () => {
    expect(waitsForPause('text')).toBe(true)
    expect(waitsForPause('money')).toBe(true)
    // Each digit of a typed year is a whole date to the browser.
    expect(waitsForPause('date')).toBe(true)
    expect(waitsForPause('choice')).toBe(false)
    expect(waitsForPause('switch')).toBe(false)
  })
})

describe('fieldError', () => {
  it('says when an amount is none', () => {
    expect(fieldError('money', 'abc')).toBe('Enter an amount, for example 40.')
    expect(fieldError('money', '-5')).not.toBeNull()
  })

  it('has nothing against an amount, an empty field or any other text', () => {
    expect(fieldError('money', '£1,250')).toBeNull()
    expect(fieldError('money', '  ')).toBeNull()
    expect(fieldError('text', 'abc')).toBeNull()
    expect(fieldError('date', '')).toBeNull()
  })
})

describe('what is on, in words', () => {
  it('names the filter once, whatever is on in it', () => {
    const on = filterOn(
      ['from £40', 'budgetMin', 'budgetMax'],
      [null, 'nothing'],
      ['per hour', 'budgetType'],
    )
    expect(on).toEqual([
      { words: 'from £40', fields: ['budgetMin', 'budgetMax'] },
      { words: 'per hour', fields: ['budgetType'] },
    ])
    expect(filterWords('Budget', on)).toBe('Budget: from £40, per hour')
    expect(filterWords('Budget', [])).toBe('Budget')
  })

  it('is only the name for a filter that is on or off', () => {
    const on = filterOn(['', 'rtw'])
    expect(on).toHaveLength(1)
    expect(filterWords('Waiting for a check', on)).toBe('Waiting for a check')
  })

  it('says one end, the other, or both', () => {
    expect(rangeWords('£40', '')).toBe('from £40')
    expect(rangeWords('', '£90')).toBe('up to £90')
    expect(rangeWords('£40', '£90')).toBe('£40 to £90')
    expect(rangeWords('', '')).toBeNull()
  })

  it('says days short, with the year when it is another one', () => {
    const now = Date.parse('2026-12-23T12:00:00.000Z')
    expect(dayRange('2026-12-01', '', now)).toBe('from 1 Dec')
    expect(dayRange('2026-12-01', '2027-01-04', now)).toBe('1 Dec to 4 Jan')
    expect(dayRange('', '2025-12-01', now)).toBe('up to 1 Dec 2025')
    expect(dayRange('', '', now)).toBeNull()
  })
})

describe('fieldReader', () => {
  it('reads what was changed and leaves the rest', () => {
    const read = fieldReader(new URLSearchParams({ q: ' tap ', status: '' }))
    const trim = (raw: string) => raw.trim()
    expect(read('q', 'old', trim)).toBe('tap')
    // Emptied is a change too.
    expect(read('status', 'OPEN', trim)).toBe('')
    expect(read('poster', 'pat', trim)).toBe('pat')
  })
})
