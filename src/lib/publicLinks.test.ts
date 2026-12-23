import { afterEach, describe, expect, it } from 'vitest'

import { publicAppOrigin, publicPageUrl, publicTaskUrl } from './publicLinks'

const ORIGINAL_APP_URL = process.env.NEXT_PUBLIC_APP_URL

afterEach(() => {
  if (ORIGINAL_APP_URL == null) delete process.env.NEXT_PUBLIC_APP_URL
  else process.env.NEXT_PUBLIC_APP_URL = ORIGINAL_APP_URL
})

describe('publicTaskUrl', () => {
  it('defaults to the live Slashie origin', () => {
    delete process.env.NEXT_PUBLIC_APP_URL
    expect(publicAppOrigin()).toBe('https://slashie.app')
    expect(publicTaskUrl('abc123')).toBe('https://slashie.app/tasks/abc123')
  })

  it('uses NEXT_PUBLIC_APP_URL when set', () => {
    process.env.NEXT_PUBLIC_APP_URL = 'https://www.slashie.app/'
    expect(publicTaskUrl('task-1')).toBe('https://www.slashie.app/tasks/task-1')
  })
})

describe('publicPageUrl', () => {
  it('is the address for a page of the live site, with its search part', () => {
    delete process.env.NEXT_PUBLIC_APP_URL
    for (const page of [
      'https://slashie.app/',
      'https://www.slashie.app/search?mode=tasks',
      'https://slashie.app/tasks/abc?x=1#top',
    ]) {
      expect(publicPageUrl(page)).toBe(page)
    }
  })

  it('is null for every other address', () => {
    delete process.env.NEXT_PUBLIC_APP_URL
    for (const page of [
      'https://example.test/slashie.app',
      'http://slashie.app/',
      'https://slashie.app@example.test/',
      'https://someone@slashie.app/',
      'https://slashie.app.example.test/',
      'https://admin.slashie.app/tasks',
      'javascript:alert(1)',
      '//example.test/',
      '/search',
      '',
    ]) {
      expect(publicPageUrl(page)).toBeNull()
    }
  })

  it('accepts the site this panel is set up for', () => {
    process.env.NEXT_PUBLIC_APP_URL = 'https://staging.slashie.app/'
    expect(publicPageUrl('https://staging.slashie.app/search')).toBe(
      'https://staging.slashie.app/search',
    )
  })
})
