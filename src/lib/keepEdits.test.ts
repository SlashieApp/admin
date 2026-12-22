import { describe, expect, it } from 'vitest'

import { keepEdits } from './keepEdits'

describe('keepEdits: a form that loads again while someone types', () => {
  const loaded = { name: 'Wren', verified: false, methods: ['CASH'] }

  it('keeps what was typed and takes the rest from the new answer', () => {
    expect(
      keepEdits(
        { ...loaded, name: 'Wren Example' },
        loaded,
        { name: 'Someone else', verified: true, methods: ['CARD'] },
      ),
    ).toEqual({ name: 'Wren Example', verified: true, methods: ['CARD'] })
  })

  it('takes the new answer when nothing was typed', () => {
    const next = { name: 'New', verified: true, methods: [] }
    expect(keepEdits({ ...loaded, methods: ['CASH'] }, loaded, next)).toEqual(next)
  })

  it('keeps a list that was changed', () => {
    const typed = { ...loaded, methods: ['CASH', 'CARD'] }
    expect(keepEdits(typed, loaded, loaded)).toEqual(typed)
  })
})
