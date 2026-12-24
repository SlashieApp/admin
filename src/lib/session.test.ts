import { CombinedGraphQLErrors, ServerError } from '@apollo/client/errors'
import { describe, expect, it } from 'vitest'

import { isSessionOver, pageAddress } from './session'

const said = (message: string) =>
  new CombinedGraphQLErrors({ errors: [{ message }] })

describe('isSessionOver', () => {
  it('is so when the API lets no one in with this session', () => {
    expect(isSessionOver(said('UNAUTHENTICATED'))).toBe(true)
    expect(isSessionOver(said('USER_NOT_FOUND'))).toBe(true)
    expect(isSessionOver(said('ACCOUNT_DELETED'))).toBe(true)
  })

  it('is not so after a fault, which may be over in a second', () => {
    expect(isSessionOver(new TypeError('Failed to fetch'))).toBe(false)
    expect(isSessionOver(said('Something went wrong. Try again.'))).toBe(false)
    expect(
      isSessionOver(
        new ServerError('Response not successful: Received status code 502', {
          response: new Response(null, { status: 502 }),
          bodyText: '',
        }),
      ),
    ).toBe(false)
    expect(isSessionOver(undefined)).toBe(false)
  })
})

describe('pageAddress', () => {
  it('has the page and its filters', () => {
    const page = new URL('https://admin.example/tasks?status=OPEN&view=map')
    expect(pageAddress(page)).toBe('/tasks?status=OPEN&view=map')
    expect(pageAddress(new URL('https://admin.example'))).toBe('/')
  })

  it('never leads to another site', () => {
    const page = new URL('https://admin.example//elsewhere.example/tasks')
    expect(page.pathname).toBe('//elsewhere.example/tasks')
    expect(pageAddress(page)).toBe('/elsewhere.example/tasks')
    expect(pageAddress(new URL('https://admin.example/\\elsewhere.example'))).toBe(
      '/elsewhere.example',
    )
  })
})
