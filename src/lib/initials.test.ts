import { describe, expect, it } from 'vitest'

import { initials } from './initials'

describe('initials', () => {
  it('takes the first and the last name', () => {
    expect(initials('Ada Li')).toBe('AL')
    expect(initials('  ada maria  li ')).toBe('AL')
  })

  it('takes one letter where there is one word', () => {
    expect(initials('Ada')).toBe('A')
    expect(initials('陳大文')).toBe('陳')
  })

  it('reads an email up to the @', () => {
    expect(initials('ops@example.com')).toBe('O')
    expect(initials('ada.li@example.com')).toBe('AL')
  })

  it('has nothing to say about nothing', () => {
    expect(initials('  ')).toBe('')
  })
})
