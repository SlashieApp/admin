import { describe, expect, it } from 'vitest'

import { mailLink, phoneLink } from './mailLink'

describe('phoneLink', () => {
  it('has the digits only, and the + of another country', () => {
    expect(phoneLink('07700 900 123')).toBe('tel:07700900123')
    expect(phoneLink('+44 (0)7700-900123')).toBe('tel:+4407700900123')
  })
})

describe('mailLink', () => {
  it('is an address alone', () => {
    expect(mailLink('pat@example.com')).toBe('mailto:pat@example.com')
  })

  it('takes a draft along, with its lines and spaces', () => {
    const href = mailLink('pat@example.com', {
      subject: 'Re: your Slashie feedback',
      body: 'Thanks for writing in.\n\n> The quote form is confusing.',
    })
    expect(href.startsWith('mailto:pat@example.com?')).toBe(true)
    expect(href).toContain('subject=Re%3A%20your%20Slashie%20feedback')
    expect(href).toContain('The%20quote%20form%20is%20confusing.')
    expect(href).not.toContain('+')
  })

  it('keeps an odd address in one piece', () => {
    const odd = 'a?b=c&d,e+f@example.com'
    const { pathname, search } = new URL(mailLink(odd, { subject: '', body: '' }))
    expect(decodeURIComponent(pathname)).toBe(odd)
    expect(search).toBe('?subject=&body=')
  })
})
