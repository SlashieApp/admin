import { describe, expect, it } from 'vitest'

import nextConfig from '../../next.config'
import { orderLabel, sortInUse, sortToKeep } from './listParams'
import {
  accountState,
  parseUserListFilters,
  sortUsers,
  toUserListQueryVariables,
  userFilterKey,
  userFiltersFromForm,
  userFiltersOn,
  userListPath,
  userOrders,
  type UserListRow,
  usersEmptyMessage,
  usersOwnOrder,
} from './userList'

function params(query: string) {
  return new URLSearchParams(query)
}

function user(
  partial: Partial<UserListRow> & Pick<UserListRow, 'id' | 'email'>,
): UserListRow {
  return {
    createdAt: '2026-09-18T12:00:00.000Z',
    disabled: false,
    profile: { name: 'Pat Lee' },
    worker: null,
    ...partial,
  }
}

describe('toUserListQueryVariables', () => {
  it('sends search, disabled, worker, created bounds, and cursor to adminUsers', () => {
    expect(
      toUserListQueryVariables(
        parseUserListFilters(
          params('q=pat&disabled=1&worker=0&from=2026-09-01&to=2026-09-30&after=u9'),
        ),
      ),
    ).toEqual({
      first: 25,
      search: 'pat',
      disabled: true,
      isWorker: false,
      createdAfter: '2026-09-01T00:00:00.000Z',
      createdBefore: '2026-09-30T23:59:59.999Z',
      after: 'u9',
    })
  })

  it('sends only page size with no filters', () => {
    expect(toUserListQueryVariables(parseUserListFilters(params('')))).toEqual({
      first: 25,
    })
  })
})

describe('sortUsers', () => {
  it('sorts the fetched page', () => {
    const rows = [
      user({ id: '1', email: 'pat@x.com' }),
      user({ id: '2', email: 'lee@x.com', profile: { name: 'Lee' } }),
    ]
    expect(
      sortUsers(rows, parseUserListFilters(params('sort=name&dir=asc'))).map(
        (row) => row.id,
      ),
    ).toEqual(['2', '1'])
  })
})

describe('the order of the people', () => {
  const worker = (id: string, status: string, patch = {}) =>
    user({
      id,
      email: `${id}@x.com`,
      worker: {
        id: `w-${id}`,
        verification: {
          rightToWork: {
            status,
            recheckDue: false,
            renewalPending: false,
            ...patch,
          },
        },
      },
    })

  it('puts the checks an admin has to do first, and who is no worker last', () => {
    const rows = [
      user({ id: 'customer', email: 'c@x.com' }),
      worker('verified', 'VERIFIED'),
      worker('nothing', 'NOT_STARTED'),
      worker('failed', 'FAILED'),
      worker('waiting', 'PENDING', { pendingMethod: 'SHARE_CODE' }),
      worker('ended', 'EXPIRED', { pendingMethod: 'SHARE_CODE' }),
    ]
    expect(
      sortUsers(rows, parseUserListFilters(params('sort=rtw&dir=asc'))).map(
        (row) => row.id,
      ),
    ).toEqual(['waiting', 'ended', 'failed', 'nothing', 'verified', 'customer'])
  })

  it('offers the longest wait first only to those who look at the waiting list', () => {
    const own = (query: string) => {
      const filters = parseUserListFilters(params(query))
      const order = sortInUse(filters, usersOwnOrder(filters))
      return orderLabel(userOrders(filters), order, [])
    }
    expect(own('')).toBe('Newest first')
    expect(own('check=waiting')).toBe('Longest wait first')
    expect(own('check=waiting&sort=created')).toBe('Newest first')
    expect(own('sort=name&dir=asc')).toBe('Name, A to Z')
  })

  it('keeps every order on offer in the address, but for the API\'s own', () => {
    const paths = (query: string) => {
      const filters = parseUserListFilters(params(query))
      return userOrders(filters).map((one) =>
        userListPath({ ...filters, ...sortToKeep(one, usersOwnOrder(filters)) }),
      )
    }
    expect(paths('')[0]).toBe('/users')
    expect(paths('check=waiting').slice(0, 2)).toEqual([
      '/users?check=waiting',
      '/users?check=waiting&sort=created',
    ])
    expect(new Set(paths('check=waiting')).size).toBe(6)
  })
})

describe('userListPath', () => {
  it('uses /users and omits defaults', () => {
    expect(userListPath({})).toBe('/users')
    expect(userListPath({ q: 'pat', disabled: 'yes' })).toBe(
      '/users?q=pat&disabled=1',
    )
    expect(userListPath({ worker: 'yes', after: 'u9' })).toBe(
      '/users?worker=1&after=u9',
    )
  })
})

describe('the filter bar on Users', () => {
  it('ignores what the bar does not own: the page and the sort', () => {
    expect(
      userFilterKey(
        parseUserListFilters(
          params('q=pat&check=waiting&after=u9&first=50&sort=name&dir=asc'),
        ),
      ),
    ).toBe('/users?q=pat&check=waiting')
  })

  it('says every filter that is on, and which fields take it off', () => {
    const on = (query: string) =>
      Object.values(userFiltersOn(parseUserListFilters(params(query)))).flat()
    // The search and who is shown are there for all to see.
    expect(on('q=pat&worker=1&sort=name')).toEqual([])
    expect(on('disabled=1&check=waiting&from=2001-12-01')).toEqual([
      { words: '', fields: ['check'] },
      { words: 'Disabled', fields: ['disabled'] },
      { words: 'from 1 Dec 2001', fields: ['from', 'to'] },
    ])
    expect(on('disabled=0')).toEqual([{ words: 'Active', fields: ['disabled'] }])
  })

  it('takes a filter off by emptying its fields', () => {
    const filters = parseUserListFilters(
      params('q=pat&worker=1&disabled=1&check=waiting&from=2001-12-01'),
    )
    const data = new FormData()
    for (const { fields } of Object.values(userFiltersOn(filters)).flat()) {
      for (const field of fields) data.set(field, '')
    }
    expect(userListPath(userFiltersFromForm(data, filters))).toBe(
      '/users?q=pat&worker=1',
    )
  })

  // Otherwise the fields would start again while someone is typing in them.
  it.each([
    { q: ' pat   smith ', disabled: 'yes' },
    { q: 'a&b=c?d#e', worker: 'no', check: 'waiting' },
    { from: '2026-12-01', to: '0002-01-01', worker: 'nope' },
  ])('reads back from the address what the fields asked for: %j', (fields) => {
    const data = new FormData()
    for (const [name, value] of Object.entries(fields)) data.set(name, value)
    const asked = userFiltersFromForm(data, parseUserListFilters(params('')))
    const landed = parseUserListFilters(
      new URL(userListPath(asked), 'https://x.test').searchParams,
    )
    expect(userFilterKey(landed)).toBe(userFilterKey(asked))
  })
})

describe('accountState', () => {
  it('says when an account is stopped, leaving or both', () => {
    const leaving = '2027-01-20T12:00:00.000Z'
    expect(accountState({ disabled: false, deletionScheduledFor: null })).toEqual({
      words: 'Active',
      tone: 'plain',
    })
    expect(accountState({ disabled: true, deletionScheduledFor: null })).toEqual({
      words: 'Disabled',
      tone: 'bad',
    })
    expect(accountState({ disabled: false, deletionScheduledFor: leaving })).toEqual(
      { words: 'Leaving', tone: 'warn' },
    )
    expect(accountState({ disabled: true, deletionScheduledFor: leaving })).toEqual(
      { words: 'Disabled, leaving', tone: 'bad' },
    )
  })
})

describe('right to work waiting filter', () => {
  it('asks adminUsers for waiting workers when the filter is on', () => {
    expect(
      toUserListQueryVariables(parseUserListFilters(params('check=waiting'))),
    ).toEqual({ first: 25, rightToWorkWaiting: true })
  })

  it('sends nothing when the filter is off or the value is unknown', () => {
    for (const query of ['', 'check=all', 'check=1', 'check=', 'rtw=1']) {
      expect(
        toUserListQueryVariables(parseUserListFilters(params(query))),
      ).toEqual({ first: 25 })
    }
  })

  it('works together with another filter and the cursor', () => {
    expect(
      toUserListQueryVariables(
        parseUserListFilters(params('check=waiting&disabled=0&after=u9')),
      ),
    ).toEqual({
      first: 25,
      disabled: false,
      rightToWorkWaiting: true,
      after: 'u9',
    })
  })

  it('reads the filter from the form and goes back to the first page', () => {
    const data = new FormData()
    data.set('check', 'waiting')
    const next = userFiltersFromForm(
      data,
      parseUserListFilters(params('after=u9')),
    )
    expect(next.check).toBe('waiting')
    expect(next.after).toBe('')
  })

  it('keeps the filter in the page address', () => {
    expect(userListPath({ check: 'waiting' })).toBe('/users?check=waiting')
    expect(userListPath({ check: 'all' })).toBe('/users')
    expect(
      userListPath({ check: 'waiting', disabled: 'no', after: 'u9' }),
    ).toBe('/users?disabled=0&check=waiting&after=u9')
  })

  it('keeps the API order (longest wait first) when no column sort is set', () => {
    const rows = [
      user({ id: 'old', email: 'z@x.com' }),
      user({ id: 'new', email: 'a@x.com' }),
    ]
    expect(
      sortUsers(rows, parseUserListFilters(params('check=waiting'))).map(
        (row) => row.id,
      ),
    ).toEqual(['old', 'new'])
  })

  it('says so when nobody is waiting', () => {
    expect(usersEmptyMessage({ check: 'waiting' })).toBe(
      'No one is waiting for a check.',
    )
    expect(usersEmptyMessage({ check: 'all' })).toBe(
      'No people for this filter.',
    )
  })
})

describe('a link from before the Inbox', () => {
  it('still turns the filter on in a search', () => {
    const filters = parseUserListFilters(params('worker=1&rtw=waiting&q=sam'))
    expect(filters.check).toBe('waiting')
    expect(userListPath(filters)).toBe('/users?q=sam&worker=1&check=waiting')
  })

  it('goes to the Checks tab, unless it holds any other filter of People', async () => {
    const [rule] = (await nextConfig.redirects?.()) ?? []
    expect(rule).toMatchObject({
      source: '/users',
      has: [{ type: 'query', key: 'rtw', value: 'waiting' }],
      destination: '/checks',
    })
    const every = userListPath({
      q: 'sam',
      disabled: 'yes',
      worker: 'yes',
      check: 'waiting',
      from: '2026-12-01',
      to: '2026-12-02',
    })
    const known = (rule?.missing ?? []).map((one) => one.key)
    expect(known.sort()).toEqual(
      [...new URL(every, 'https://x.test').searchParams.keys()].sort(),
    )
  })
})
