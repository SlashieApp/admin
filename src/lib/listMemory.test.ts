import { describe, expect, it } from 'vitest'

import { createListMemory, stepBefore } from './listMemory'

describe('how a list was left', () => {
  it('gives the last address of each list, or the list itself', () => {
    const memory = createListMemory()
    expect(memory.addressOf('/tasks')).toBe('/tasks')
    memory.left('/tasks', '/tasks?status=OPEN')
    memory.left('/tasks', '/tasks?status=OPEN&after=t9')
    expect(memory.addressOf('/tasks')).toBe('/tasks?status=OPEN&after=t9')
    expect(memory.addressOf('/users')).toBe('/users')
  })

  it('knows the row that was opened last', () => {
    const memory = createListMemory()
    expect(memory.openedIn('/tasks')).toBeNull()
    memory.open('/tasks', 't1')
    memory.open('/tasks', 't2')
    expect(memory.openedIn('/tasks')).toBe('t2')
    expect(memory.openedIn('/users')).toBeNull()
  })

  it('keeps the last sixteen pages of rows', () => {
    const memory = createListMemory()
    for (let page = 1; page <= 16; page++) {
      memory.keepPage(`/tasks?after=${page}`, { page })
    }
    // Seen again, so it is not the oldest any more.
    memory.keepPage('/tasks?after=1', { page: 1 })
    memory.keepPage('/tasks?after=17', { page: 17 })
    expect(memory.pageAt('/tasks?after=1')).toEqual({ page: 1 })
    expect(memory.pageAt('/tasks?after=2')).toBeNull()
    expect(memory.pageAt('/tasks?after=17')).toEqual({ page: 17 })
  })

  it('says once that a Back link led to a list', () => {
    const memory = createListMemory()
    memory.goBackTo('/tasks')
    expect(memory.cameBackTo('/tasks')).toBe(true)
    expect(memory.cameBackTo('/tasks')).toBe(false)
    // It led to another list, so this one starts at its top.
    memory.goBackTo('/users')
    expect(memory.cameBackTo('/tasks')).toBe(false)
    expect(memory.cameBackTo('/users')).toBe(false)
  })

  it('forgets everything when someone logs out', () => {
    const memory = createListMemory()
    memory.left('/users', '/users?q=pat')
    memory.open('/users', 'u1')
    memory.keepPage('/users?q=pat', { rows: ['Pat'] })
    memory.forget()
    expect(memory.addressOf('/users')).toBe('/users')
    expect(memory.openedIn('/users')).toBeNull()
    expect(memory.pageAt('/users?q=pat')).toBeNull()
  })
})

describe('the step before this one', () => {
  const steps = (index: number, ...urls: string[]) => ({
    currentEntry: { index },
    entries: () => urls.map((url) => ({ url })),
  })

  it('is the address one step back', () => {
    expect(stepBefore(steps(1, 'https://x.test/tasks', 'https://x.test/tasks/1'))).toBe(
      'https://x.test/tasks',
    )
  })

  it('is not known on the first page, nor in a browser that does not say', () => {
    expect(stepBefore(steps(0, 'https://x.test/tasks/1'))).toBeNull()
    expect(stepBefore({ currentEntry: null, entries: () => [] })).toBeNull()
  })
})
