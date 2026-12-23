import { describe, expect, it } from 'vitest'

import { PAGE_TITLES, pageTitle } from './pageTitle'

describe('pageTitle', () => {
  it('reads the same as a title set by the page itself', () => {
    expect(pageTitle('Reports')).toBe('Reports · Slashie Admin')
    expect(PAGE_TITLES.template).toBe(pageTitle('%s'))
  })

  it('leaves a name as it was typed', () => {
    expect(pageTitle("Fix $& and $1, it's 100%s")).toBe(
      "Fix $& and $1, it's 100%s · Slashie Admin",
    )
  })
})
