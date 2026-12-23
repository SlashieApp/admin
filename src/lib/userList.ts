import { rightToWorkCheckLabel } from '@/lib/rightToWork'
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
    verification?: {
      rightToWork: { pendingMethod?: string | null }
    } | null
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
  data: FormData,
  current: UserListFilters,
): UserListFilters {
  return {
    ...current,
    q: String(data.get('q') ?? '').trim(),
    disabled: parseTriState(String(data.get('disabled') ?? '')),
    worker: parseTriState(String(data.get('worker') ?? '')),
    rtw: parseRightToWorkFilter(String(data.get('rtw') ?? '')),
    from: parseDateInput(String(data.get('from') ?? '')),
    to: parseDateInput(String(data.get('to') ?? '')),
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
    case 'created':
      return String(row.createdAt ?? '')
    default:
      return ''
  }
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

/** The filters the bar owns. The page and the column sort are not in it. */
export function userFilterKey(filters: UserListFilters): string {
  return userListPath({
    ...filters,
    after: '',
    first: DEFAULT_TABLE_PAGE_SIZE,
    sort: '',
  })
}

/** How many filters behind More are on. */
export function moreUserFilters(filters: UserListFilters): number {
  return [filters.worker !== 'all', filters.from, filters.to].filter(Boolean)
    .length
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
    : 'No users for this filter.'
}

/** The kind of right to work check that waits for this worker, or null. */
export function waitingCheckLabel(row: UserListRow): string | null {
  return rightToWorkCheckLabel(row.worker?.verification?.rightToWork.pendingMethod)
}
