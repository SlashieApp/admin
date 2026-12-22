import { describe, expect, it } from 'vitest'

import {
  filterFormSeen,
  filterFormSent,
  filterFormTarget,
  startFilterForm,
  waitsForPause,
} from './filterForm'

describe('a filter bar and the address', () => {
  it('keeps the fields when the address shows what the bar asked for', () => {
    const sent = filterFormSent(
      startFilterForm('/users'),
      '/users?disabled=1',
      null,
    )
    expect(filterFormSeen(sent, '/users?disabled=1')).toEqual({
      key: 0,
      value: '/users?disabled=1',
      sent: [],
      typing: null,
    })
  })

  it('starts the fields again when something else changed the address', () => {
    const typed = filterFormSeen(
      filterFormSent(startFilterForm('/users'), '/users?q=pat', 'q'),
      '/users?q=pat',
    )
    expect(typed).toMatchObject({ key: 0, typing: 'q' })
    // Clear, Back or a link.
    expect(filterFormSeen(typed, '/users')).toEqual({
      key: 1,
      value: '/users',
      sent: [],
      typing: null,
    })
  })

  it('keeps the fields while someone types on and older steps land late', () => {
    let form = startFilterForm('/users')
    form = filterFormSent(form, '/users?q=p', 'q')
    form = filterFormSent(form, '/users?q=pa', 'q')
    form = filterFormSent(form, '/users?q=pat', 'q')
    form = filterFormSeen(form, '/users?q=p')
    expect(form.key).toBe(0)
    expect(filterFormTarget(form)).toBe('/users?q=pat')
    // The middle step can be skipped.
    form = filterFormSeen(form, '/users?q=pat')
    expect(form).toMatchObject({ key: 0, value: '/users?q=pat', sent: [] })
  })

  it('knows typing on in the same field from a new step', () => {
    const start = startFilterForm('/tasks')
    expect(start.typing).toBeNull()
    const typed = filterFormSent(start, '/tasks?q=tap', 'q')
    expect(typed.typing).toBe('q')
    const chosen = filterFormSent(typed, '/tasks?q=tap&status=OPEN', null)
    expect(chosen.typing).toBeNull()
  })

  it('starts again on Back even while a step is on its way', () => {
    const form = filterFormSent(
      startFilterForm('/users?q=a'),
      '/users?q=ab',
      'q',
    )
    expect(filterFormSeen(form, '/users')).toMatchObject({
      key: 1,
      value: '/users',
      sent: [],
    })
  })

  it('does nothing when the address has not changed', () => {
    const form = startFilterForm('/users')
    expect(filterFormSeen(form, '/users')).toBe(form)
  })
})

describe('waitsForPause', () => {
  it('waits for typing, and not for a menu or a tick box', () => {
    expect(waitsForPause({ tagName: 'INPUT', type: 'search' })).toBe(true)
    expect(waitsForPause({ tagName: 'INPUT', type: 'number' })).toBe(true)
    // Each digit of a typed year is a whole date to the browser.
    expect(waitsForPause({ tagName: 'INPUT', type: 'date' })).toBe(true)
    expect(waitsForPause({ tagName: 'SELECT', type: 'select-one' })).toBe(false)
    expect(waitsForPause({ tagName: 'INPUT', type: 'checkbox' })).toBe(false)
  })
})
