import { describe, expect, it } from 'vitest'

import { ADMIN_NAV, isNavActive, rootPath } from './nav'

describe('the menu', () => {
  it('counts what is waiting beside Users, Reports and Feedback', () => {
    const counted = ADMIN_NAV.filter((item) => item.waiting).map((item) => [
      item.label,
      item.waiting,
    ])
    expect(counted).toEqual([
      ['Users', 'checks'],
      ['Reports', 'reports'],
      ['Feedback', 'feedback'],
    ])
  })

  it('marks one page at a time, on its own pages too', () => {
    const active = (pathname: string) =>
      ADMIN_NAV.filter((item) => isNavActive(item.href, pathname)).map(
        (item) => item.label,
      )
    expect(active('/dashboard')).toEqual(['Dashboard'])
    expect(active('/tasks')).toEqual(['Tasks'])
    expect(active('/tasks/64f0')).toEqual(['Tasks'])
    expect(active('/users/64f0')).toEqual(['Users'])
    expect(active('/ai')).toEqual(['AI agent'])
    expect(active('/ai/keys')).toEqual(['AI agent'])
    expect(active('/ai-keys')).toEqual(['AI keys'])
    expect(active('/usersome')).toEqual([])
  })
})

describe('rootPath', () => {
  it('opens the dashboard', () => {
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
