import { describe, expect, it } from 'vitest'

import { pageName } from './pageName'

describe('pageName: what Back says it leads to', () => {
  it('has the words of the menu', () => {
    expect(pageName('/dashboard')).toBe('Home')
    expect(pageName('/inbox')).toBe('Inbox')
    expect(pageName('/inbox/reports')).toBe('Inbox')
    expect(pageName('/reports')).toBe('Reports')
    expect(pageName('/tasks')).toBe('Tasks')
    expect(pageName('/users')).toBe('People')
    expect(pageName('/ai-keys')).toBe('AI keys')
    expect(pageName('/ai/keys')).toBe('AI keys')
    expect(pageName('/ai')).toBe('Ask AI')
  })

  it('names one task and one person', () => {
    expect(pageName('/tasks/t1')).toBe('the task')
    expect(pageName('/users/u1')).toBe('the person')
  })

  it('has none for the sign-in, which is no place to go back to', () => {
    expect(pageName('/login')).toBeNull()
    expect(pageName('/')).toBeNull()
  })
})
