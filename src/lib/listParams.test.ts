import { describe, expect, it } from 'vitest'

import {
  compareValues,
  nextSort,
  orderLabel,
  orderWords,
  parseDateInput,
  parseMoney,
  parseOptionalNumber,
  parsePageSize,
  parseSortDir,
  parseTriState,
  sortInUse,
  sortRows,
  sortToKeep,
  triStateToParam,
} from './listParams'

describe('parsePageSize', () => {
  it('accepts the ops page sizes and defaults otherwise', () => {
    expect(parsePageSize('25')).toBe(25)
    expect(parsePageSize('50')).toBe(50)
    expect(parsePageSize('100')).toBe(100)
    expect(parsePageSize('12')).toBe(25)
    expect(parsePageSize(null)).toBe(25)
  })
})

describe('parseSortDir', () => {
  it('defaults to desc', () => {
    expect(parseSortDir(null)).toBe('desc')
    expect(parseSortDir('asc')).toBe('asc')
    expect(parseSortDir('nope')).toBe('desc')
  })
})

describe('parseOptionalNumber / parseDateInput / parseTriState', () => {
  it('parses numbers and rejects junk', () => {
    expect(parseOptionalNumber('40')).toBe(40)
    expect(parseOptionalNumber('')).toBeNull()
    expect(parseOptionalNumber('nope')).toBeNull()
  })

  it('reads an amount as people type it', () => {
    expect(parseMoney('40')).toBe(40)
    expect(parseMoney(' £1,250 ')).toBe(1250)
    expect(parseMoney('12.50')).toBe(12.5)
    expect(parseMoney('0')).toBe(0)
    expect(parseMoney('')).toBeNull()
    expect(parseMoney('£')).toBeNull()
    expect(parseMoney('forty')).toBeNull()
    expect(parseMoney('-5')).toBeNull()
  })

  it('keeps YYYY-MM-DD dates only', () => {
    expect(parseDateInput('2026-09-18')).toBe('2026-09-18')
    expect(parseDateInput('18/09/2026')).toBe('')
    // A year that is still being typed is a whole date to the browser.
    expect(parseDateInput('0002-09-18')).toBe('')
    expect(parseDateInput('0202-09-18')).toBe('')
  })

  it('maps 1/0 to yes/no', () => {
    expect(parseTriState('1')).toBe('yes')
    expect(parseTriState('0')).toBe('no')
    expect(parseTriState(null)).toBe('all')
    expect(triStateToParam('yes')).toBe('1')
    expect(triStateToParam('all')).toBeNull()
  })
})

describe('sortRows', () => {
  it('sorts numbers and strings', () => {
    const rows = [
      { id: 'a', n: 2, label: 'Beta' },
      { id: 'b', n: 10, label: 'Alpha' },
    ]
    expect(
      sortRows(rows, 'n', 'asc', (row, key) =>
        key === 'n' ? row.n : row.label,
      ).map((row) => row.id),
    ).toEqual(['a', 'b'])
    expect(
      sortRows(rows, 'label', 'asc', (row, key) =>
        key === 'n' ? row.n : row.label,
      ).map((row) => row.id),
    ).toEqual(['b', 'a'])
  })
})

describe('helpers', () => {
  it('compares nulls last', () => {
    expect(compareValues(null, 1, 'asc')).toBe(1)
    expect(compareValues(1, null, 'asc')).toBe(-1)
  })

  it('toggles sort direction on the same column', () => {
    expect(nextSort('', 'desc', 'title')).toEqual({ sort: 'title', dir: 'asc' })
    expect(nextSort('title', 'asc', 'title')).toEqual({
      sort: 'title',
      dir: 'desc',
    })
  })

  it('starts some columns with the most or the latest', () => {
    expect(nextSort('title', 'asc', 'views', 'desc')).toEqual({
      sort: 'views',
      dir: 'desc',
    })
    expect(nextSort('views', 'desc', 'views', 'desc')).toEqual({
      sort: 'views',
      dir: 'asc',
    })
  })
})

describe('the order of a list', () => {
  const orders = [
    { label: 'Newest first', sort: 'posted', dir: 'desc' },
    { label: 'Oldest first', sort: 'posted', dir: 'asc' },
  ] as const
  const columns = [{ sortKey: 'budget', header: 'Budget' }]

  it('is the API\'s own when the address has none', () => {
    const own = sortInUse({ sort: '', dir: 'desc' }, 'posted')
    expect(own).toEqual({ sort: 'posted', dir: 'desc' })
    expect(sortToKeep(own, 'posted')).toEqual({ sort: '', dir: 'desc' })
  })

  it('is what the address says otherwise', () => {
    const oldest = sortInUse({ sort: 'posted', dir: 'asc' }, 'posted')
    expect(oldest).toEqual({ sort: 'posted', dir: 'asc' })
    expect(sortToKeep(oldest, 'posted')).toEqual({ sort: 'posted', dir: 'asc' })
    expect(sortToKeep({ sort: 'budget', dir: 'desc' }, 'posted')).toEqual({
      sort: 'budget',
      dir: 'desc',
    })
  })

  it('has a name, or the name of its column', () => {
    expect(orderLabel(orders, { sort: 'posted', dir: 'asc' }, columns)).toBe(
      'Oldest first',
    )
    expect(orderLabel(orders, { sort: 'budget', dir: 'asc' }, columns)).toBe(
      'By budget',
    )
    // From an old link, for a column that is no longer there.
    expect(orderLabel(orders, { sort: 'suspended', dir: 'desc' }, columns)).toBe(
      'By suspended',
    )
  })

  it('says under the list when it covers this page only', () => {
    expect(orderWords('Newest first', true)).toBe('newest first')
    expect(orderWords('Highest budget first', false)).toBe(
      'highest budget first, this page only',
    )
  })
})
