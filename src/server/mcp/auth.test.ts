import { afterEach, describe, expect, it } from 'vitest'

import {
  GRAPHQL_TOKEN_UNSET,
  adminGraphqlToken,
  bearerToken,
  tokenEquals,
} from './auth'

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

describe('tokenEquals', () => {
  it('matches equal secrets and rejects other lengths without throwing', () => {
    expect(tokenEquals('same-secret', 'same-secret')).toBe(true)
    expect(tokenEquals('same-secret', 'same-secret ')).toBe(false)
    expect(tokenEquals('short', 'a-much-longer-secret')).toBe(false)
    expect(tokenEquals('', 'secret')).toBe(false)
  })
})

describe('adminGraphqlToken', () => {
  const previous = process.env.ADMIN_GRAPHQL_TOKEN

  afterEach(() => {
    if (previous === undefined) delete process.env.ADMIN_GRAPHQL_TOKEN
    else process.env.ADMIN_GRAPHQL_TOKEN = previous
  })

  it('refuses to call Apollo when the admin JWT is unset', () => {
    delete process.env.ADMIN_GRAPHQL_TOKEN
    expect(() => adminGraphqlToken()).toThrow(GRAPHQL_TOKEN_UNSET)
  })

  it('returns the raw JWT and strips one Bearer prefix', () => {
    process.env.ADMIN_GRAPHQL_TOKEN = 'Bearer eyJ.admin.jwt'
    expect(adminGraphqlToken()).toBe('eyJ.admin.jwt')
  })
})
