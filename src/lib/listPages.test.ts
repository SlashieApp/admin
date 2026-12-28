import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { listPages, pageBefore, rememberPage } from './listPages'

function storage() {
  const held = new Map<string, string>()
  return {
    getItem: (key: string) => held.get(key) ?? null,
    setItem: (key: string, value: string) => void held.set(key, value),
  }
}

describe('pageBefore', () => {
  it('knows the way back page by page, whatever the browser did in between', () => {
    const tab = storage()
    rememberPage('/tasks', 'c1', '', tab)
    rememberPage('/tasks', 'c2', 'c1', tab)
    expect(pageBefore('/tasks', 'c2', tab)).toBe('c1')
    expect(pageBefore('/tasks', 'c1', tab)).toBe('')
    expect(pageBefore('/tasks', '', tab)).toBeNull()
  })

  it('says so when it does not know: a shared link, or another filter', () => {
    const tab = storage()
    rememberPage('/tasks', 'c1', '', tab)
    expect(pageBefore('/tasks', 'c9', tab)).toBeNull()
    expect(pageBefore('/tasks?status=OPEN', 'c1', tab)).toBeNull()
  })

  it('does not mind a browser without storage', () => {
    const blocked = {
      getItem: () => null,
      setItem: () => {
        throw new Error('blocked')
      },
    }
    expect(() => rememberPage('/tasks', 'c1', '', blocked)).not.toThrow()
    expect(pageBefore('/tasks', 'c1', null)).toBeNull()
  })
})

describe('listPages', () => {
  beforeEach(() => vi.stubGlobal('window', { sessionStorage: storage() }))
  afterEach(() => vi.unstubAllGlobals())

  function list() {
    let after = ''
    const starts = ['', 'c1', 'c2']
    const pages = () =>
      listPages({
        list: '/inbox/reports',
        after,
        nextCursor: starts[starts.indexOf(after) + 1] ?? null,
        show: (next) => {
          after = next
        },
      })
    return { pages, at: () => after, open: (start: string) => (after = start) }
  }

  it('goes on, back and to the start', () => {
    const { pages, at } = list()
    expect(pages()).toMatchObject({ hasNext: true, hasPrev: false, hasFirst: false })
    pages().onNext()
    pages().onNext()
    expect(at()).toBe('c2')
    expect(pages()).toMatchObject({ hasNext: false, hasPrev: true, hasFirst: true })
    pages().onPrev()
    expect(at()).toBe('c1')
    pages().onNext()
    pages().onFirst()
    expect(at()).toBe('')
  })

  it('goes to the right page after Back in the browser', () => {
    const { pages, at, open } = list()
    pages().onNext()
    pages().onNext()
    // Back to page 2, then Previous: page 1, not page 2 again.
    open('c1')
    pages().onPrev()
    expect(at()).toBe('')
  })

  it('offers First but no Previous on a page it did not come to with Next', () => {
    const { pages, open } = list()
    open('c2')
    expect(pages()).toMatchObject({ hasPrev: false, hasFirst: true })
  })
})
