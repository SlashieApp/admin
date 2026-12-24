import { describe, expect, it } from 'vitest'

import { filterWords } from './filterFields'
import { sortToKeep } from './listParams'
import {
  mapSummary,
  parseTaskListFilters,
  sortTasks,
  TASK_BUDGET_TYPES,
  TASK_ORDERS,
  TASK_STATUSES,
  taskBudgetTypeLabel,
  taskFilterKey,
  taskFiltersFromForm,
  taskFiltersOn,
  taskJobDay,
  taskListPath,
  TASKS_OWN_ORDER,
  taskState,
  taskStatusLabel,
  taskTone,
  taskWhen,
  toTaskListQueryVariables,
  type TaskListRow,
} from './taskList'

function params(query: string) {
  return new URLSearchParams(query)
}

function fromPath(path: string) {
  return new URL(path, 'https://x.test').searchParams
}

function task(partial: Partial<TaskListRow> & Pick<TaskListRow, 'id'>): TaskListRow {
  return {
    title: 'Leaky tap',
    categories: ['Plumbing'],
    status: 'OPEN',
    views: 3,
    suspension: null,
    budget: { amount: 80, currency: 'GBP', type: 'ONE_OFF' },
    datetime: { date: '2026-09-18' },
    poster: {
      id: 'u1',
      email: 'pat@x.com',
      profile: { name: 'Pat' },
    },
    ...partial,
  }
}

describe('parseTaskListFilters', () => {
  it('reads composed URL params', () => {
    const filters = parseTaskListFilters(
      params(
        'q=tap&status=OPEN&suspended=1&category=PLUMBING&poster=pat&budgetMin=20&budgetMax=100&budgetType=ONE_OFF&from=2026-09-01&to=2026-09-30&first=50&sort=title&dir=asc',
      ),
    )
    expect(filters).toMatchObject({
      q: 'tap',
      status: 'OPEN',
      suspended: 'yes',
      category: 'PLUMBING',
      poster: 'pat',
      budgetMin: 20,
      budgetMax: 100,
      budgetType: 'ONE_OFF',
      from: '2026-09-01',
      to: '2026-09-30',
      first: 50,
      sort: 'title',
      dir: 'asc',
    })
  })
})

describe('toTaskListQueryVariables', () => {
  it('sends search, status, and suspended to adminTasks', () => {
    expect(
      toTaskListQueryVariables(
        parseTaskListFilters(params('q=tap&status=OPEN&suspended=0&first=50')),
      ),
    ).toEqual({
      first: 50,
      filter: { search: 'tap', status: ['OPEN'], suspended: false },
    })
    expect(
      toTaskListQueryVariables(parseTaskListFilters(params('suspended=1'))),
    ).toEqual({ first: 25, filter: { suspended: true } })
  })

  it('sends no suspended filter for Any, and never the deprecated hidden filter', () => {
    const any = toTaskListQueryVariables(parseTaskListFilters(params('')))
    expect(any).toEqual({ first: 25 })
    // The old visibility URL param is ignored: it no longer maps to any filter.
    const legacy = toTaskListQueryVariables(
      parseTaskListFilters(params('visibility=hidden&suspended=1')),
    )
    expect(legacy.filter).toEqual({ suspended: true })
    expect(legacy.filter).not.toHaveProperty('hidden')
  })

  it('sends every toolbar filter to adminTasks, with created-date bounds in UTC', () => {
    expect(
      toTaskListQueryVariables(
        parseTaskListFilters(
          params(
            'category=PLUMBING&poster=pat&budgetMin=20&budgetMax=100&budgetType=ONE_OFF&from=2026-09-01&to=2026-09-30&after=c2',
          ),
        ),
      ),
    ).toEqual({
      first: 25,
      after: 'c2',
      filter: {
        category: 'PLUMBING',
        posterSearch: 'pat',
        budgetMin: 20,
        budgetMax: 100,
        budgetType: 'ONE_OFF',
        createdAfter: '2026-09-01T00:00:00.000Z',
        createdBefore: '2026-09-30T23:59:59.999Z',
      },
    })
  })

  it('omits filter when only page size is set', () => {
    expect(toTaskListQueryVariables(parseTaskListFilters(params('')))).toEqual({
      first: 25,
    })
  })
})

describe('sortTasks', () => {
  it('sorts the fetched page', () => {
    const rows = [task({ id: '1' }), task({ id: '2', title: 'Garden tidy' })]
    expect(
      sortTasks(rows, parseTaskListFilters(params('sort=title&dir=asc'))).map(
        (row) => row.id,
      ),
    ).toEqual(['2', '1'])
  })

  it('sorts suspended tasks (any reason) after the rest, or first when descending', () => {
    const rows = [
      task({ id: 'ok' }),
      task({ id: 'slashie', suspension: { bySlashie: true, posterSuspended: false } }),
      task({ id: 'poster', suspension: { bySlashie: false, posterSuspended: true } }),
    ]
    expect(
      sortTasks(rows, parseTaskListFilters(params('sort=suspended&dir=asc'))).map(
        (row) => row.id,
      ),
    ).toEqual(['ok', 'slashie', 'poster'])
    expect(
      sortTasks(rows, parseTaskListFilters(params('sort=suspended&dir=desc'))).map(
        (row) => row.id,
      ),
    ).toEqual(['slashie', 'poster', 'ok'])
  })
})

describe('the order of the tasks', () => {
  const order = (query: string, rows: TaskListRow[]) =>
    sortTasks(rows, parseTaskListFilters(params(query))).map((row) => row.id)

  it('puts an open budget and a job with no day last, both ways', () => {
    const rows = [
      task({ id: 'open', budget: null, datetime: { type: 'FLEXIBLE' } }),
      task({ id: 'small', budget: { amount: 20 }, datetime: { date: '2026-12-24' } }),
      task({ id: 'big', budget: { amount: 300 }, datetime: { date: '2026-12-28' } }),
    ]
    expect(order('sort=budget&dir=asc', rows)).toEqual(['small', 'big', 'open'])
    expect(order('sort=budget', rows)).toEqual(['big', 'small', 'open'])
    expect(order('sort=date&dir=asc', rows)).toEqual(['small', 'big', 'open'])
    expect(order('sort=date', rows)).toEqual(['big', 'small', 'open'])
  })

  it('goes by the time of posting, and not only by the day', () => {
    const rows = [
      task({ id: 'noon', createdAt: '2026-12-22T12:00:00.000Z' }),
      task({ id: 'one', createdAt: '2026-12-22T13:00:00.000Z' }),
    ]
    expect(order('sort=posted', rows)).toEqual(['one', 'noon'])
    expect(order('sort=posted&dir=asc', rows)).toEqual(['noon', 'one'])
  })

  it('keeps every order on offer in the address, but for the API\'s own', () => {
    const paths = TASK_ORDERS.map((one) =>
      taskListPath(sortToKeep(one, TASKS_OWN_ORDER)),
    )
    expect(paths).toEqual([
      '/tasks',
      '/tasks?sort=posted&dir=asc',
      '/tasks?sort=date&dir=asc',
      '/tasks?sort=budget',
      '/tasks?sort=views',
      '/tasks?sort=title&dir=asc',
    ])
  })
})

describe('TASK_STATUSES', () => {
  it('matches the live TaskStatus enum (job completion lives on Order)', () => {
    expect(TASK_STATUSES).toEqual(['DRAFT', 'OPEN', 'AWARDED', 'CANCELLED'])
  })
})

describe('taskListPath', () => {
  it('omits default params so the tasks URL stays shareable', () => {
    expect(taskListPath({})).toBe('/tasks')
    expect(taskListPath({ q: 'tap', status: 'OPEN', first: 50 })).toBe(
      '/tasks?q=tap&status=OPEN&first=50',
    )
    expect(taskListPath({ status: 'OPEN', after: 'c2' })).toBe(
      '/tasks?status=OPEN&after=c2',
    )
  })

  it('keeps the suspended filter in the URL, like the Users filters', () => {
    expect(taskListPath({ suspended: 'yes' })).toBe('/tasks?suspended=1')
    expect(taskListPath({ suspended: 'no', status: 'OPEN' })).toBe(
      '/tasks?status=OPEN&suspended=0',
    )
    expect(taskListPath({ suspended: 'all' })).toBe('/tasks')
    expect(
      parseTaskListFilters(fromPath(taskListPath({ suspended: 'yes' })))
        .suspended,
    ).toBe('yes')
  })
})

describe('words for a task', () => {
  it('uses the website\'s word for each status', () => {
    expect(TASK_STATUSES.map(taskStatusLabel)).toEqual([
      'Draft',
      'Open',
      'Booked',
      'Cancelled',
    ])
    expect(taskStatusLabel('ON_HOLD')).toBe('On hold')
  })

  it('says the time of the job on its own page', () => {
    const now = Date.parse('2026-12-23T12:00:00.000Z')
    const when = (what: Parameters<typeof taskWhen>[0]) => taskWhen(what, now)
    expect(when({ type: 'EXACT', date: '2026-12-28' })).toBe('Mon 28 Dec')
    expect(when({ type: 'EXACT', date: '2026-12-28', time: '14:00' })).toBe(
      'Mon 28 Dec, 14:00',
    )
    // Only an exact day has a time.
    expect(when({ type: 'BEFORE', date: '2026-12-28', time: '14:00' })).toBe(
      'Before 28 Dec',
    )
    expect(when({ type: 'FLEXIBLE', date: null, time: '14:00' })).toBe('Flexible')
    expect(when(null)).toBe('')
  })

  it('says the day in a list, with the weekday', () => {
    const now = Date.parse('2026-12-23T12:00:00.000Z')
    const day = (when: Parameters<typeof taskJobDay>[0]) => taskJobDay(when, now)
    expect(day({ type: 'EXACT', date: '2026-12-28' })).toBe('Mon 28 Dec')
    expect(day({ type: 'BEFORE', date: '2027-01-08' })).toBe('Before 8 Jan')
    expect(day({ type: 'EXACT', date: '2025-12-28' })).toBe('28 Dec 2025')
    expect(day({ type: 'FLEXIBLE', date: null })).toBe('Flexible')
    expect(day({ type: 'BEFORE', date: null })).toBe('Flexible')
    expect(day(null)).toBe('')
    expect(day({ date: 'next week' })).toBe('next week')
  })

  it('says the state of a task, and that it is suspended', () => {
    const suspension = { bySlashie: false, posterSuspended: true }
    expect(taskState({ status: 'OPEN' })).toBe('Open')
    expect(taskState({ status: 'OPEN', suspension })).toBe('Open, suspended')
    expect(TASK_STATUSES.map((status) => taskTone({ status }))).toEqual([
      'draft',
      'open',
      'done',
      'off',
    ])
    expect(taskTone({ status: 'AWARDED', suspension })).toBe('bad')
    expect(taskTone({ status: 'ON_HOLD' })).toBe('plain')
  })

  it('names each budget type', () => {
    expect(TASK_BUDGET_TYPES.map(taskBudgetTypeLabel)).toEqual([
      'Fixed price',
      'Per day',
      'Per hour',
    ])
  })
})

describe('the filter bar on Tasks', () => {
  it('ignores what the bar does not own: the view, the page and the sort', () => {
    const filters = parseTaskListFilters(
      params('q=tap&status=OPEN&view=map&after=c2&first=50&sort=title&dir=asc'),
    )
    expect(filters.view).toBe('map')
    expect(taskFilterKey(filters)).toBe('/tasks?q=tap&status=OPEN')
    expect(taskFilterKey(parseTaskListFilters(params('sort=title')))).toBe(
      '/tasks',
    )
  })

  it('says every filter that is on, and which fields take it off', () => {
    const on = (query: string) =>
      Object.values(taskFiltersOn(parseTaskListFilters(params(query)))).flat()
    // The search is in its own field for all to see.
    expect(on('q=tap&view=map&sort=title')).toEqual([])
    expect(on('category=Plumbing&budgetMin=0')).toEqual([
      { words: 'Plumbing', fields: ['category'] },
      { words: 'from £0', fields: ['budgetMin', 'budgetMax'] },
    ])
    const all = on(
      'status=OPEN&category=a&poster=b&budgetMin=1&budgetMax=2&budgetType=ONE_OFF&suspended=0&from=2001-12-01&to=2001-12-02&bbox=51,-1,52,0',
    )
    expect(all.map((part) => part.words)).toEqual([
      'Open',
      'not suspended',
      'a',
      '£1 to £2',
      'fixed price',
      '“b”',
      '1 Dec 2001 to 2 Dec 2001',
      'this area',
    ])
  })

  it('takes a filter off by emptying its fields', () => {
    const filters = parseTaskListFilters(
      params(
        'q=tap&status=OPEN&category=a&poster=b&budgetMin=1&budgetMax=2&budgetType=ONE_OFF&suspended=0&from=2001-12-01&to=2001-12-02&bbox=51,-1,52,0&view=map&after=c2',
      ),
    )
    for (const { fields } of Object.values(taskFiltersOn(filters)).flat()) {
      const data = new FormData()
      for (const field of fields) data.set(field, '')
      const left = taskFiltersFromForm(data, filters)
      const before = Object.values(taskFiltersOn(filters)).flat().length
      expect(Object.values(taskFiltersOn(left)).flat()).toHaveLength(before - 1)
      expect(left).toMatchObject({ q: 'tap', view: 'map', after: '' })
    }
  })

  it('reads as one line for each filter', () => {
    const { status, budget } = taskFiltersOn(
      parseTaskListFilters(
        params('status=OPEN&suspended=1&budgetMin=1250&budgetType=PER_HOUR'),
      ),
    )
    expect(filterWords('Status', status)).toBe('Status: Open, suspended')
    expect(filterWords('Budget', budget)).toBe('Budget: from £1,250, per hour')
  })

  // Otherwise the fields would start again while someone is typing in them.
  it.each([
    { q: '  leaky   tap ', budgetMin: '010', budgetMax: '1e3' },
    { q: 'a&b=c?d#e', poster: ' pat@x.com ', category: 'Home & garden' },
    { budgetMin: '0', from: '2026-12-01', to: '0002-01-01', suspended: 'no' },
    { status: 'nope', budgetType: 'nope', budgetMax: 'abc' },
    { budgetMin: '£1,250', budgetMax: '-4', bbox: '51,-1,52,0' },
  ])('reads back from the address what the fields asked for: %j', (fields) => {
    const data = new FormData()
    for (const [name, value] of Object.entries(fields)) data.set(name, value)
    const asked = taskFiltersFromForm(data, parseTaskListFilters(params('')))
    const landed = parseTaskListFilters(fromPath(taskListPath(asked)))
    expect(taskFilterKey(landed)).toBe(taskFilterKey(asked))
  })
})

describe('taskFiltersFromForm', () => {
  it('reads the toolbar fields and keeps the rest of the current URL', () => {
    const current = parseTaskListFilters(
      params('sort=title&dir=asc&category=Plumbing&budgetMin=40&after=c2'),
    )
    const data = new FormData()
    data.set('q', ' tap ')
    data.set('status', 'OPEN')
    data.set('poster', 'pat')
    data.set('suspended', 'no')
    expect(taskFiltersFromForm(data, current)).toMatchObject({
      q: 'tap',
      status: 'OPEN',
      poster: 'pat',
      suspended: 'no',
      sort: 'title',
      dir: 'asc',
      // Not in the fields, so nobody changed them.
      category: 'Plumbing',
      budgetMin: 40,
      after: '',
    })
  })
})

describe('the map view', () => {
  it('is in the address, and an area alone is a filter of the list', () => {
    expect(taskListPath({ view: 'map', status: 'OPEN' })).toBe(
      '/tasks?status=OPEN&view=map',
    )
    expect(parseTaskListFilters(params('view=map')).view).toBe('map')
    // An address from before there was a map view.
    expect(parseTaskListFilters(params('bbox=51,-1,52,0')).view).toBe('list')
    expect(parseTaskListFilters(params('view=globe')).view).toBe('list')
  })

  it('asks for as many tasks as the API gives at once', () => {
    expect(
      toTaskListQueryVariables(
        parseTaskListFilters(params('view=map&status=OPEN&first=50')),
      ),
    ).toEqual({ first: 100, filter: { status: ['OPEN'] } })
  })

  it('says how many tasks it shows, and how many have no place', () => {
    const all = { placed: 9, shown: 9, isFirst: true, hasMore: false }
    expect(mapSummary(all)).toBe('9 tasks')
    expect(mapSummary({ ...all, placed: 1, shown: 1 })).toBe('1 task')
    expect(mapSummary({ ...all, placed: 8 })).toBe('9 tasks, 1 with no place yet')
    expect(mapSummary({ ...all, placed: 0, shown: 0 })).toBe('No tasks to show.')
    expect(mapSummary({ ...all, placed: 0 })).toBe(
      'None of these tasks has a place on the map.',
    )
  })

  it('says when there are more tasks than it shows', () => {
    const page = { placed: 97, shown: 100, hasMore: true }
    expect(mapSummary({ ...page, isFirst: true })).toBe(
      'The 100 newest tasks, 3 with no place yet',
    )
    expect(mapSummary({ ...page, isFirst: false })).toBe(
      '100 tasks on this page, 3 with no place yet',
    )
  })
})

describe('bbox filter', () => {
  it('parses and serializes the map viewport', () => {
    const filters = parseTaskListFilters(
      params('bbox=51.4,-0.2,51.6,0.1&status=OPEN'),
    )
    expect(filters.bbox).toEqual({
      swLat: 51.4,
      swLng: -0.2,
      neLat: 51.6,
      neLng: 0.1,
    })
    expect(taskListPath(filters)).toBe(
      '/tasks?status=OPEN&bbox=51.4%2C-0.2%2C51.6%2C0.1',
    )
  })

  it('sends bbox on adminTasks', () => {
    expect(
      toTaskListQueryVariables(
        parseTaskListFilters(params('bbox=51.4,-0.2,51.6,0.1')),
      ),
    ).toEqual({
      first: 25,
      filter: {
        bbox: { swLat: 51.4, swLng: -0.2, neLat: 51.6, neLng: 0.1 },
      },
    })
  })
})
