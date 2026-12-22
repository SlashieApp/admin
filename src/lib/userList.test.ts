import { describe, expect, it } from 'vitest'

import {
  moreUserFilters,
  parseUserListFilters,
  RIGHT_TO_WORK_WAITING_PATH,
  sortUsers,
  toUserListQueryVariables,
  userFilterKey,
  userFiltersFromForm,
  userListPath,
  waitingCheckLabel,
  type UserListRow,
  usersEmptyMessage,
  usersIntro,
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
          params('q=pat&rtw=waiting&after=u9&first=50&sort=name&dir=asc'),
        ),
      ),
    ).toBe('/users?q=pat&rtw=waiting')
  })

  it('counts only the filters behind More', () => {
    const count = (query: string) =>
      moreUserFilters(parseUserListFilters(params(query)))
    expect(count('q=pat&disabled=1&rtw=waiting')).toBe(0)
    expect(count('worker=1')).toBe(1)
    expect(count('worker=0&from=2026-12-01&to=2026-12-02')).toBe(3)
  })

  // Otherwise the fields would start again while someone is typing in them.
  it.each([
    { q: ' pat   smith ', disabled: 'yes' },
    { q: 'a&b=c?d#e', worker: 'no', rtw: 'waiting' },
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

describe('right to work waiting filter', () => {
  it('asks adminUsers for waiting workers when the filter is on', () => {
    expect(
      toUserListQueryVariables(parseUserListFilters(params('rtw=waiting'))),
    ).toEqual({ first: 25, rightToWorkWaiting: true })
  })

  it('sends nothing when the filter is off or the value is unknown', () => {
    for (const query of ['', 'rtw=all', 'rtw=1', 'rtw=']) {
      expect(
        toUserListQueryVariables(parseUserListFilters(params(query))),
      ).toEqual({ first: 25 })
    }
  })

  it('works together with another filter and the cursor', () => {
    expect(
      toUserListQueryVariables(
        parseUserListFilters(params('rtw=waiting&disabled=0&after=u9')),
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
    data.set('rtw', 'waiting')
    const next = userFiltersFromForm(
      data,
      parseUserListFilters(params('after=u9')),
    )
    expect(next.rtw).toBe('waiting')
    expect(next.after).toBe('')
  })

  it('keeps the filter in the page address', () => {
    expect(userListPath({ rtw: 'waiting' })).toBe('/users?rtw=waiting')
    expect(userListPath({ rtw: 'all' })).toBe('/users')
    expect(userListPath({ rtw: 'waiting', disabled: 'no', after: 'u9' })).toBe(
      '/users?disabled=0&rtw=waiting&after=u9',
    )
  })

  it('keeps the API order (longest wait first) when no column sort is set', () => {
    const rows = [
      user({ id: 'old', email: 'z@x.com' }),
      user({ id: 'new', email: 'a@x.com' }),
    ]
    expect(
      sortUsers(rows, parseUserListFilters(params('rtw=waiting'))).map(
        (row) => row.id,
      ),
    ).toEqual(['old', 'new'])
  })

  it('says so when nobody is waiting', () => {
    expect(usersEmptyMessage({ rtw: 'waiting' })).toBe(
      'No one is waiting for a check.',
    )
    expect(usersEmptyMessage({ rtw: 'all' })).toBe('No users for this filter.')
    expect(usersIntro({ rtw: 'waiting' })).toContain('Longest wait first')
  })

  it('covers both kinds of check a person does by hand', () => {
    expect(usersIntro({ rtw: 'waiting' })).toContain('share code')
    expect(usersIntro({ rtw: 'waiting' })).toContain('passport')
  })

  it('labels each worker with the kind of check that waits', () => {
    const waiting = (pendingMethod: string | null) =>
      user({
        id: '1',
        email: 'pat@x.com',
        worker: { id: 'w1', verification: { rightToWork: { pendingMethod } } },
      })
    expect(waitingCheckLabel(waiting('SHARE_CODE'))).toBe('Share code')
    expect(waitingCheckLabel(waiting('MANUAL_PASSPORT'))).toBe(
      'British or Irish passport, manual check',
    )
    expect(waitingCheckLabel(waiting(null))).toBeNull()
    expect(waitingCheckLabel(user({ id: '2', email: 'lee@x.com' }))).toBeNull()
  })

  it('gives the dashboard a link that turns the filter on', () => {
    expect(RIGHT_TO_WORK_WAITING_PATH).toBe('/users?rtw=waiting')
    expect(
      parseUserListFilters(
        new URL(RIGHT_TO_WORK_WAITING_PATH, 'https://x.test').searchParams,
      ).rtw,
    ).toBe('waiting')
  })
})
