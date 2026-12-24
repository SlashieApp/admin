import { describe, expect, it, vi } from 'vitest'

import { createVersionMemory } from './newVersion'

describe('a newer version of the panel', () => {
  it('is out when another build answers than the page was opened with', () => {
    const memory = createVersionMemory()
    const changed = vi.fn()
    memory.subscribe(changed)
    memory.hear({ build: 'b1' })
    memory.hear({ build: 'b1' })
    expect(memory.isBehind()).toBe(false)
    changed.mockClear()

    memory.hear({ build: 'b2' })
    expect(memory.isBehind()).toBe(true)
    expect(changed).toHaveBeenCalledOnce()
    memory.hear({ build: 'b3' })
    expect(memory.isBehind()).toBe(true)
  })

  it('is not out any more when the server went back to that build', () => {
    const memory = createVersionMemory()
    for (const build of ['b1', 'b2', 'b1']) memory.hear({ build })
    expect(memory.isBehind()).toBe(false)
  })

  it('is never read from an answer that is something else', () => {
    const memory = createVersionMemory()
    const unclear = [null, 'b9', {}, { build: 9 }, { build: '' }, ['b9']]
    for (const answer of unclear) memory.hear(answer)
    // The first clear one is still the page's own.
    memory.hear({ build: 'b1' })
    for (const answer of unclear) memory.hear(answer)
    expect(memory.isBehind()).toBe(false)
  })
})
