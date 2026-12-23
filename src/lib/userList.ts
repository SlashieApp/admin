import {
  dayRange,
  fieldReader,
  filterOn,
  type FieldData,
} from '@/lib/filterFields'
import {
  rightToWorkInList,
  type RightToWorkState,
  type RightToWorkView,
} from '@/lib/rightToWork'
import type { StateTone } from '@/lib/stateTone'
import { isWorkerUser } from '@/lib/userInput'
import {
  dayEndIso,
  dayStartIso,
  DEFAULT_TABLE_PAGE_SIZE,
  parseDateInput,
  parseOptionalString,
  parsePageSize,
  parseSortDir,
  parseTriState,
  setParam,
  sortRows,
  triStateToParam,
  type ListOrder,
  type SortDir,
  type TriState,
} from '@/lib/listParams'
import {
  DEFAULT_ADMIN_PAGE_SIZE,
  toAdminUserListVariables,
  type AdminUserListVariables,
} from '@/lib/search'

/** `waiting`: only workers whose right to work waits for a check, by share code or passport. */
export type RightToWorkFilter = 'all' | 'waiting'

export function parseRightToWorkFilter(
  raw: string | null | undefined,
): RightToWorkFilter {
  return raw === 'waiting' ? 'waiting' : 'all'
}

export type UserListFilters = {
  q: string
  disabled: TriState
  worker: TriState
  rtw: RightToWorkFilter
  from: string
  to: string
  after: string
  first: number
  sort: string
  dir: SortDir
}

export type UserListRow = {
  id: string
  email: string
  createdAt?: unknown
  disabled?: boolean | null
  deletionScheduledFor?: unknown
  profile?: { name?: string | null } | null
  worker?: {
    id?: string | null
    verification?: { rightToWork: RightToWorkView } | null
  } | null
}

const EMPTY_FILTERS: UserListFilters = {
  q: '',
  disabled: 'all',
  worker: 'all',
  rtw: 'all',
  from: '',
  to: '',
  after: '',
  first: DEFAULT_TABLE_PAGE_SIZE,
  sort: '',
  dir: 'desc',
}

export function userFiltersFromForm(
  data: FieldData,
  current: UserListFilters,
): UserListFilters {
  const read = fieldReader(data)
  return {
    ...current,
    q: read('q', current.q, parseOptionalString),
    disabled: read('disabled', current.disabled, parseTriState),
    worker: read('worker', current.worker, parseTriState),
    rtw: read('rtw', current.rtw, parseRightToWorkFilter),
    from: read('from', current.from, parseDateInput),
    to: read('to', current.to, parseDateInput),
    after: '',
  }
}

export function parseUserListFilters(
  params: Pick<URLSearchParams, 'get'>,
): UserListFilters {
  return {
    q: parseOptionalString(params.get('q')),
    disabled: parseTriState(params.get('disabled')),
    worker: parseTriState(params.get('worker')),
    rtw: parseRightToWorkFilter(params.get('rtw')),
    from: parseDateInput(params.get('from')),
    to: parseDateInput(params.get('to')),
    after: parseOptionalString(params.get('after')),
    first: parsePageSize(params.get('first')),
    sort: parseOptionalString(params.get('sort')),
    dir: parseSortDir(params.get('dir')),
  }
}

export function toUserListQueryVariables(
  filters: UserListFilters,
): AdminUserListVariables {
  const vars = toAdminUserListVariables(
    filters.q,
    filters.first || DEFAULT_ADMIN_PAGE_SIZE,
  )
  if (filters.disabled !== 'all') vars.disabled = filters.disabled === 'yes'
  if (filters.worker !== 'all') vars.isWorker = filters.worker === 'yes'
  if (filters.rtw === 'waiting') vars.rightToWorkWaiting = true
  if (filters.from) vars.createdAfter = dayStartIso(filters.from)
  if (filters.to) vars.createdBefore = dayEndIso(filters.to)
  if (filters.after) vars.after = filters.after
  return vars
}

/**
 * Sorts the fetched page only (column sort). Filters are all server-side.
 * With no column sort the API order is kept: newest first, or longest wait
 * first when the right to work filter is on.
 */
export function sortUsers<T extends UserListRow>(
  rows: T[],
  filters: UserListFilters,
): T[] {
  return sortRows(rows, filters.sort, filters.dir, userSortValue)
}

export function userSortValue(row: UserListRow, key: string): unknown {
  switch (key) {
    case 'name':
      return row.profile?.name || row.email
    case 'email':
      return row.email
    case 'role':
      return isWorkerUser(row) ? 'worker' : 'customer'
    case 'status':
      if (row.disabled) return 'disabled'
      return row.deletionScheduledFor ? 'leaving' : 'active'
    case 'rtw':
      // Someone who is not a worker has no check, and comes last.
      return isWorkerUser(row) ? RIGHT_TO_WORK_ORDER.indexOf(checkState(row)) : null
    case 'created':
      return String(row.createdAt ?? '')
    default:
      return ''
  }
}

/** What an admin has to do comes first, and what is settled last. */
const RIGHT_TO_WORK_ORDER: readonly RightToWorkState[] = [
  'waiting',
  'renewalWaiting',
  'expired',
  'recheckDue',
  'failed',
  'nothingSent',
  'verified',
]

function checkState(row: UserListRow): RightToWorkState {
  return rightToWorkInList(row.worker?.verification?.rightToWork).state
}

export function userListPath(filters: Partial<UserListFilters> = {}): string {
  const next = { ...EMPTY_FILTERS, ...filters }
  const params = new URLSearchParams()
  setParam(params, 'q', next.q)
  const disabled = triStateToParam(next.disabled)
  if (disabled) params.set('disabled', disabled)
  const worker = triStateToParam(next.worker)
  if (worker) params.set('worker', worker)
  if (next.rtw === 'waiting') params.set('rtw', 'waiting')
  setParam(params, 'from', next.from)
  setParam(params, 'to', next.to)
  setParam(params, 'after', next.after)
  if (next.first !== DEFAULT_TABLE_PAGE_SIZE) {
    params.set('first', String(next.first))
  }
  setParam(params, 'sort', next.sort)
  if (next.sort && next.dir !== 'desc') params.set('dir', next.dir)
  const qs = params.toString()
  return qs ? `/users?${qs}` : '/users'
}

/** The filters the bar owns. The page and the order are not in it. */
export function userFilterKey(filters: UserListFilters): string {
  return userListPath({
    ...filters,
    after: '',
    first: DEFAULT_TABLE_PAGE_SIZE,
    sort: '',
  })
}

/** What is on in each filter of the bar. The search says so itself. */
export function userFiltersOn({ rtw, disabled, from, to }: UserListFilters) {
  return {
    waiting: filterOn([rtw === 'waiting' ? '' : null, 'rtw']),
    account: filterOn([
      disabled === 'all' ? null : disabled === 'yes' ? 'Disabled' : 'Active',
      'disabled',
    ]),
    joined: filterOn([dayRange(from, to), 'from', 'to']),
  }
}

/**
 * The column that shows the API's own order: newest first. Those who wait for a
 * check come longest wait first, and no column shows that.
 */
export function usersOwnOrder(filters: Pick<UserListFilters, 'rtw'>): string {
  return filters.rtw === 'waiting' ? 'wait' : 'created'
}

const USER_ORDERS: readonly ListOrder[] = [
  { label: 'Newest first', sort: 'created', dir: 'desc' },
  { label: 'Oldest first', sort: 'created', dir: 'asc' },
  { label: 'Name, A to Z', sort: 'name', dir: 'asc' },
  { label: 'Name, Z to A', sort: 'name', dir: 'desc' },
  { label: 'By right to work', sort: 'rtw', dir: 'asc' },
]

const LONGEST_WAIT_FIRST: ListOrder = {
  label: 'Longest wait first',
  sort: 'wait',
  dir: 'desc',
}

/** What the list can be put in order by, where the columns have no room. */
export function userOrders(
  filters: Pick<UserListFilters, 'rtw'>,
): readonly ListOrder[] {
  return filters.rtw === 'waiting'
    ? [LONGEST_WAIT_FIRST, ...USER_ORDERS]
    : USER_ORDERS
}

/** An account in a list. Slashie can disable one, and a person can leave: also both. */
export function accountState(
  user: Pick<UserListRow, 'disabled' | 'deletionScheduledFor'>,
): { words: string; tone: StateTone } {
  const leaving = Boolean(user.deletionScheduledFor)
  if (user.disabled) {
    return { words: leaving ? 'Disabled, leaving' : 'Disabled', tone: 'bad' }
  }
  return leaving
    ? { words: 'Leaving', tone: 'warn' }
    : { words: 'Active', tone: 'plain' }
}

/** Users list with only workers whose right to work waits for a check. */
export const RIGHT_TO_WORK_WAITING_PATH = userListPath({ rtw: 'waiting' })

export function usersIntro(filters: Pick<UserListFilters, 'rtw'>): string {
  return filters.rtw === 'waiting'
    ? 'Workers waiting for a right to work check, by share code or by passport. Longest wait first. Open a worker to do the check.'
    : 'Everyone with a Slashie account, workers included.'
}

export function usersEmptyMessage(filters: Pick<UserListFilters, 'rtw'>): string {
  return filters.rtw === 'waiting'
    ? 'No one is waiting for a check.'
    : 'No people for this filter.'
}
