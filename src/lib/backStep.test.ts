import { describe, expect, it, vi } from 'vitest'

import { createBackStep } from './backStep'

/** A browser with one page open, and what was asked of its history. */
function browser() {
  const asked: string[] = []
  const jobs: (() => void)[] = []
  let href = '/tasks'
  const step = createBackStep(
    {
      push: () => asked.push('push'),
      back: () => asked.push('back'),
      href: () => href,
    },
    (run) => jobs.push(run),
  )
  return {
    asked,
    step,
    goTo: (next: string) => {
      href = next
    },
    /** What the browser does once the click is over. */
    settle: () => {
      while (jobs.length > 0) jobs.shift()?.()
    },
  }
}

describe('Back on a phone', () => {
  it('adds one step while something is open, and takes it back after', () => {
    const { asked, step, settle } = browser()
    const gone = step.cover(() => {})
    settle()
    expect(asked).toEqual(['push'])
    gone()
    settle()
    expect(asked).toEqual(['push', 'back'])
  })

  it('closes what is open, and stays on the page', () => {
    const { asked, step, settle } = browser()
    const close = vi.fn(() => gone())
    const gone = step.cover(close)
    settle()
    step.moved()
    settle()
    expect(close).toHaveBeenCalledTimes(1)
    // The browser already went back. Asking again would leave the page.
    expect(asked).toEqual(['push'])
  })

  it('does not answer to the step it takes back itself', () => {
    const { step, settle } = browser()
    const close = vi.fn()
    const gone = step.cover(() => {})
    settle()
    gone()
    settle()
    step.cover(close)
    step.moved()
    expect(close).not.toHaveBeenCalled()
  })

  it('keeps one step when a menu makes way for a question', () => {
    const { asked, step, settle } = browser()
    const menuGone = step.cover(() => {})
    settle()
    menuGone()
    step.cover(() => {})
    settle()
    expect(asked).toEqual(['push'])
  })

  it('closes the one on top first', () => {
    const { asked, step, settle } = browser()
    const under = vi.fn()
    const over = vi.fn(() => overGone())
    step.cover(under)
    const overGone = step.cover(over)
    settle()
    step.moved()
    settle()
    expect(over).toHaveBeenCalledTimes(1)
    expect(under).not.toHaveBeenCalled()
    // The one under it is still open, so it gets a step of its own.
    expect(asked).toEqual(['push', 'push'])
  })

  it('gives the step to the page a link goes to', () => {
    const { asked, step, settle, goTo } = browser()
    const gone = step.cover(() => {})
    settle()
    expect(step.follow()).toBe(true)
    gone()
    goTo('/users')
    settle()
    expect(asked).toEqual(['push'])
    expect(step.follow()).toBe(false)
  })

  it('leaves the step alone when the page changed the address meanwhile', () => {
    const { asked, step, settle, goTo } = browser()
    const gone = step.cover(() => {})
    settle()
    goTo('/tasks?status=OPEN')
    gone()
    settle()
    expect(asked).toEqual(['push'])
  })

  it('has nothing to do when nothing is open', () => {
    const { asked, step, settle } = browser()
    step.moved()
    settle()
    expect(asked).toEqual([])
    expect(step.follow()).toBe(false)
  })
})
