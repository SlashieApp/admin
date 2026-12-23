import { describe, expect, it } from 'vitest'

import {
  DAILY_NAV,
  isNavActive,
  isOpenItem,
  MORE_NAV,
  rootPath,
  waitingFor,
} from './nav'

const ALL = [...DAILY_NAV, ...MORE_NAV]

describe('the menu', () => {
  it('has four daily pages, so a phone has room for them and More', () => {
    expect(DAILY_NAV.map((item) => item.label)).toEqual([
      'Home',
      'Inbox',
      'Tasks',
      'People',
    ])
    expect(MORE_NAV.map((item) => item.label)).toEqual([
      'Announcements',
      'AI keys',
    ])
  })

  it('counts everything that waits beside Inbox, and nothing anywhere else', () => {
    const counts = { reports: 3, checks: 2, feedback: 4 }
    expect(
      ALL.map((item) => [item.label, waitingFor(item, counts)]).filter(
        ([, count]) => count !== 0,
      ),
    ).toEqual([['Inbox', 9]])
    // Not known yet is not the same as none.
    expect(ALL.map((item) => waitingFor(item, null))).toEqual(ALL.map(() => 0))
  })

  it('marks one page at a time, on its own pages too', () => {
    const active = (pathname: string) =>
      ALL.filter((item) => isOpenItem(item, pathname)).map((item) => item.label)
    expect(active('/dashboard')).toEqual(['Home'])
    expect(active('/inbox')).toEqual(['Inbox'])
    // Each kind has an address of its own, and is a tab of the Inbox.
    expect(active('/reports')).toEqual(['Inbox'])
    expect(active('/checks')).toEqual(['Inbox'])
    expect(active('/feedback')).toEqual(['Inbox'])
    expect(active('/tasks')).toEqual(['Tasks'])
    expect(active('/tasks/64f0')).toEqual(['Tasks'])
    expect(active('/users/64f0')).toEqual(['People'])
    expect(active('/ai-keys')).toEqual(['AI keys'])
    expect(active('/usersome')).toEqual([])
    // Ask AI has a button of its own, and so have its pages.
    expect(active('/ai')).toEqual([])
    expect(active('/ai/keys')).toEqual([])
    expect(isNavActive('/ai', '/ai/keys')).toBe(true)
    expect(isNavActive('/ai', '/ai-keys')).toBe(false)
  })
})

describe('rootPath', () => {
  it('opens the first page of the menu', () => {
    expect(rootPath(new URLSearchParams())).toBe('/dashboard')
    expect(rootPath(new URLSearchParams('utm_source=mail'))).toBe('/dashboard')
  })

  it('keeps an old link to the task list working, filters and all', () => {
    expect(rootPath(new URLSearchParams('status=OPEN&suspended=1'))).toBe(
      '/tasks?status=OPEN&suspended=1',
    )
    expect(rootPath(new URLSearchParams('q=tap&first=50'))).toBe(
      '/tasks?q=tap&first=50',
    )
  })
})
