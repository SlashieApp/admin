import { describe, expect, it } from 'vitest'

import { menuMove, pickRows } from './menuKeys'

describe('menuMove', () => {
  const choices = ['Any', 'Draft', 'Open', 'Booked', 'Cancelled']

  it('goes round with the arrows, and to the ends', () => {
    expect(menuMove('ArrowDown', 0, choices)).toBe(1)
    expect(menuMove('ArrowDown', 4, choices)).toBe(0)
    expect(menuMove('ArrowUp', 0, choices)).toBe(4)
    expect(menuMove('ArrowUp', 3, choices)).toBe(2)
    expect(menuMove('Home', 3, choices)).toBe(0)
    expect(menuMove('End', 0, choices)).toBe(4)
  })

  it('starts at an end when nothing in it has the focus', () => {
    expect(menuMove('ArrowDown', -1, choices)).toBe(0)
    expect(menuMove('ArrowUp', -1, choices)).toBe(4)
  })

  it('goes to the next choice with that letter', () => {
    const names = ['Any', 'Assembly', 'Cleaning', 'Appliance repair']
    expect(menuMove('a', 0, names)).toBe(1)
    expect(menuMove('A', 1, names)).toBe(3)
    expect(menuMove('a', 3, names)).toBe(0)
    expect(menuMove('c', 2, names)).toBe(2)
    expect(menuMove('z', 0, names)).toBeNull()
  })

  it('leaves the other keys alone', () => {
    for (const key of ['Enter', ' ', 'Tab', 'Escape', 'ArrowLeft']) {
      expect(menuMove(key, 0, choices)).toBeNull()
    }
    expect(menuMove('ArrowDown', -1, [])).toBeNull()
  })
})

describe('pickRows', () => {
  const known = ['Plumbing', 'Garden work', 'Home cleaning']
  const values = (value: string, text: string) =>
    pickRows(known, value, text).map((row) => row.value)

  it('offers all of them, and none, when nothing is typed', () => {
    expect(values('', '')).toEqual(['', ...known])
    expect(values('Plumbing', ' ')).toEqual(['', ...known])
    expect(pickRows(known, '', '')[0]?.label).toBe('Any')
  })

  it('shows a value that is on but not one of them', () => {
    expect(values('Kite repair', '')).toEqual(['', 'Kite repair', ...known])
  })

  it('narrows as someone types, and still takes the text itself', () => {
    expect(values('', 'IN')).toEqual(['Plumbing', 'Home cleaning', 'IN'])
    expect(pickRows(known, '', ' kite ')).toEqual([
      { value: 'kite', label: 'Only “kite”' },
    ])
  })

  it('does not offer the same thing twice', () => {
    expect(values('', 'plumbing')).toEqual(['Plumbing'])
  })
})
