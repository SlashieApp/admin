import { describe, expect, it } from 'vitest'

import { AI_KEY_PREFIX, bearerToken, presentedAiKey } from './auth'

describe('bearerToken', () => {
  it('reads a bearer credential and ignores the scheme case', () => {
    expect(bearerToken('Bearer secret-value')).toBe('secret-value')
    expect(bearerToken('bearer secret-value')).toBe('secret-value')
    expect(bearerToken('  Bearer   secret-value  ')).toBe('secret-value')
  })

  it('rejects missing, empty, and non-bearer schemes', () => {
    expect(bearerToken(null)).toBeNull()
    expect(bearerToken('Bearer')).toBeNull()
    expect(bearerToken('Basic secret-value')).toBeNull()
    expect(bearerToken('secret-value')).toBeNull()
  })
})

describe('presentedAiKey', () => {
  it('reads an AI key from a bearer header', () => {
    expect(presentedAiKey(`Bearer ${AI_KEY_PREFIX}abc123`)).toBe(
      `${AI_KEY_PREFIX}abc123`,
    )
    expect(presentedAiKey(`bearer  ${AI_KEY_PREFIX}abc123 `)).toBe(
      `${AI_KEY_PREFIX}abc123`,
    )
  })

  it('is null for anything else', () => {
    expect(presentedAiKey(null)).toBeNull()
    expect(presentedAiKey(`${AI_KEY_PREFIX}abc123`)).toBeNull()
    expect(presentedAiKey(`Basic ${AI_KEY_PREFIX}abc123`)).toBeNull()
    expect(presentedAiKey(`Bearer ${AI_KEY_PREFIX}`)).toBeNull()
    // A sign-in token or the old shared secret is not an AI key.
    expect(presentedAiKey('Bearer eyJ.admin.jwt')).toBeNull()
    expect(presentedAiKey('Bearer old-shared-secret')).toBeNull()
  })
})
