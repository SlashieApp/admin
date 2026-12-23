import { countWords, inWords, moneyWords, shortDay } from '@/lib/dossier'
import {
  dayRange,
  fieldReader,
  filterOn,
  rangeWords,
  type FieldData,
} from '@/lib/filterFields'
import {
  bboxToParam,
  parseBBoxParam,
  type GeoBBox,
} from '@/lib/geo'
import {
  dayEndIso,
  dayStartIso,
  DEFAULT_TABLE_PAGE_SIZE,
  parseDateInput,
  parseMoney,
  parseOptionalNumber,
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
  toAdminTaskListVariables,
  type AdminTaskListVariables,
} from '@/lib/search'
import type { StateTone } from '@/lib/stateTone'
import { isTaskSuspended, type TaskSuspensionLike } from '@/lib/suspension'

export const TASKS_PATH = '/tasks'

export const TASK_STATUSES = [
  'DRAFT',
  'OPEN',
  'AWARDED',
  'CANCELLED',
] as const

export const TASK_BUDGET_TYPES = ['ONE_OFF', 'PER_DAY', 'PER_HOUR'] as const

export type TaskStatusValue = (typeof TASK_STATUSES)[number]

/** The website's words, so the panel and the site read the same. */
const TASK_STATUS_LABELS: Record<TaskStatusValue, string> = {
  DRAFT: 'Draft',
  OPEN: 'Open',
  AWARDED: 'Booked',
  CANCELLED: 'Cancelled',
}

const TASK_BUDGET_TYPE_LABELS: Record<
  (typeof TASK_BUDGET_TYPES)[number],
  string
> = {
  ONE_OFF: 'Fixed price',
  PER_DAY: 'Per day',
  PER_HOUR: 'Per hour',
}

/** A state this panel does not know yet still reads as words. */
export function taskStatusLabel(status: string): string {
  return TASK_STATUS_LABELS[status as TaskStatusValue] ?? inWords(status)
}

export function taskBudgetTypeLabel(
  type: (typeof TASK_BUDGET_TYPES)[number],
): string {
  return TASK_BUDGET_TYPE_LABELS[type]
}

const TASK_STATUS_TONES: Record<TaskStatusValue, StateTone> = {
  DRAFT: 'draft',
  OPEN: 'open',
  AWARDED: 'done',
  CANCELLED: 'off',
}

type TaskState = { status: string; suspension?: TaskSuspensionLike }

/** The state of a task, in the list and on the map. Suspended comes first. */
export function taskTone({ status, suspension }: TaskState): StateTone {
  if (isTaskSuspended(suspension)) return 'bad'
  return TASK_STATUS_TONES[status as TaskStatusValue] ?? 'plain'
}

/** "Open", or "Open, suspended". */
export function taskState({ status, suspension }: TaskState): string {
  const label = taskStatusLabel(status)
  return isTaskSuspended(suspension) ? `${label}, suspended` : label
}

export type TaskStatusFilter = TaskStatusValue | 'ALL'
export type TaskBudgetTypeFilter = (typeof TASK_BUDGET_TYPES)[number] | 'ALL'

export type TaskListFilters = {
  q: string
  status: TaskStatusFilter
  /** Suspended for any reason: any / yes / no (`AdminTaskFilter.suspended`). */
  suspended: TriState
  category: string
  poster: string
  budgetMin: number | null
  budgetMax: number | null
  budgetType: TaskBudgetTypeFilter
  from: string
  to: string
  /** One area of the map. */
  bbox: GeoBBox | null
  view: 'list' | 'map'
  after: string
  first: number
  sort: string
  dir: SortDir
}

/** The map shows as many as the API gives at once. */
export const TASKS_ON_MAP = 100

type TaskWhen = {
  type?: string | null
  date?: string | null
  time?: string | null
}

/** When the job is, as the website says it: "20 Dec 2026", "Before 20 Dec 2026", "Flexible". */
export function taskWhen(when: TaskWhen | null | undefined): string {
  const day = when?.date?.trim()
  if (when?.type === 'FLEXIBLE' || (when?.type === 'BEFORE' && !day)) {
    return 'Flexible'
  }
  if (!day) return '—'
  const date = new Date(day)
  const words = Number.isNaN(date.getTime())
    ? day
    : date.toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
      })
  if (when?.type === 'BEFORE') return `Before ${words}`
  const time = when?.time?.trim()
  return time ? `${words}, ${time}` : words
}

/** The same, short enough for a list: "Mon 28 Dec". Empty when it is not known. */
export function taskJobDay(
  when: TaskWhen | null | undefined,
  now: number = Date.now(),
): string {
  const day = when?.date?.trim()
  const before = when?.type === 'BEFORE'
  if (when?.type === 'FLEXIBLE' || (before && !day)) return 'Flexible'
  if (!day) return ''
  const words = shortDay(day, { now, weekday: !before, timeZone: 'UTC' }) || day
  return before ? `Before ${words}` : words
}

export type TaskListRow = {
  id: string
  title: string
  /** Open-text categories (BE-79). */
  categories: readonly string[]
  status: string
  createdAt?: unknown
  views?: number | null
  /** Null when the task is not suspended (BE-108). */
  suspension?: TaskSuspensionLike
  budget?: {
    amount?: number | null
    currency?: string | null
    type?: string | null
  } | null
  datetime?: TaskWhen | null
  poster?: {
    id?: string | null
    email?: string | null
    profile?: { name?: string | null } | null
  } | null
}

const EMPTY_FILTERS: TaskListFilters = {
  q: '',
  status: 'ALL',
  suspended: 'all',
  category: '',
  poster: '',
  budgetMin: null,
  budgetMax: null,
  budgetType: 'ALL',
  from: '',
  to: '',
  bbox: null,
  view: 'list',
  after: '',
  first: DEFAULT_TABLE_PAGE_SIZE,
  sort: '',
  dir: 'desc',
}

export function parseTaskStatusFilter(
  value: string | null | undefined,
): TaskStatusFilter {
  return TASK_STATUSES.includes(value as TaskStatusValue)
    ? (value as TaskStatusValue)
    : 'ALL'
}

export function parseTaskBudgetTypeFilter(
  value: string | null | undefined,
): TaskBudgetTypeFilter {
  return TASK_BUDGET_TYPES.includes(value as (typeof TASK_BUDGET_TYPES)[number])
    ? (value as (typeof TASK_BUDGET_TYPES)[number])
    : 'ALL'
}

export function taskFiltersFromForm(
  data: FieldData,
  current: TaskListFilters,
): TaskListFilters {
  const read = fieldReader(data)
  return {
    ...current,
    q: read('q', current.q, parseOptionalString),
    status: read('status', current.status, parseTaskStatusFilter),
    suspended: read('suspended', current.suspended, parseTriState),
    category: read('category', current.category, parseOptionalString),
    poster: read('poster', current.poster, parseOptionalString),
    budgetMin: read('budgetMin', current.budgetMin, parseMoney),
    budgetMax: read('budgetMax', current.budgetMax, parseMoney),
    budgetType: read(
      'budgetType',
      current.budgetType,
      parseTaskBudgetTypeFilter,
    ),
    from: read('from', current.from, parseDateInput),
    to: read('to', current.to, parseDateInput),
    bbox: read('bbox', current.bbox, parseBBoxParam),
    after: '',
  }
}

export function parseTaskListFilters(
  params: Pick<URLSearchParams, 'get'>,
): TaskListFilters {
  return {
    q: parseOptionalString(params.get('q')),
    status: parseTaskStatusFilter(params.get('status')),
    suspended: parseTriState(params.get('suspended')),
    category: parseOptionalString(params.get('category')),
    poster: parseOptionalString(params.get('poster')),
    budgetMin: parseOptionalNumber(params.get('budgetMin')),
    budgetMax: parseOptionalNumber(params.get('budgetMax')),
    budgetType: parseTaskBudgetTypeFilter(params.get('budgetType')),
    from: parseDateInput(params.get('from')),
    to: parseDateInput(params.get('to')),
    bbox: parseBBoxParam(params.get('bbox')),
    view: params.get('view') === 'map' ? 'map' : 'list',
    after: parseOptionalString(params.get('after')),
    first: parsePageSize(params.get('first')),
    sort: parseOptionalString(params.get('sort')),
    dir: parseSortDir(params.get('dir')),
  }
}

export function toTaskListQueryVariables(
  filters: TaskListFilters,
): AdminTaskListVariables {
  const vars = toAdminTaskListVariables(
    filters.q,
    filters.view === 'map'
      ? TASKS_ON_MAP
      : filters.first || DEFAULT_ADMIN_PAGE_SIZE,
  )
  const extras: NonNullable<AdminTaskListVariables['filter']> = {
    ...vars.filter,
  }
  if (filters.status !== 'ALL') extras.status = [filters.status]
  if (filters.suspended !== 'all') extras.suspended = filters.suspended === 'yes'
  if (filters.category) extras.category = filters.category
  if (filters.poster) extras.posterSearch = filters.poster
  if (filters.budgetMin != null) extras.budgetMin = filters.budgetMin
  if (filters.budgetMax != null) extras.budgetMax = filters.budgetMax
  if (filters.budgetType !== 'ALL') extras.budgetType = filters.budgetType
  if (filters.from) extras.createdAfter = dayStartIso(filters.from)
  if (filters.to) extras.createdBefore = dayEndIso(filters.to)
  if (filters.bbox) extras.bbox = filters.bbox
  const page = filters.after ? { after: filters.after } : {}
  if (Object.keys(extras).length === 0) return { first: vars.first, ...page }
  return { first: vars.first, filter: extras, ...page }
}

/** Sorts the fetched page only (column sort). Filters are all server-side. */
export function sortTasks<T extends TaskListRow>(
  rows: T[],
  filters: TaskListFilters,
): T[] {
  return sortRows(rows, filters.sort, filters.dir, taskSortValue)
}

export function taskSortValue(row: TaskListRow, key: string): unknown {
  switch (key) {
    case 'title':
      return row.title
    case 'status':
      return row.status
    case 'category':
      return row.categories.join(', ')
    case 'poster':
      return row.poster?.profile?.name || row.poster?.email || ''
    // An open budget and a job with no day come last, whichever way it is.
    case 'budget':
      return row.budget?.amount ?? null
    case 'suspended':
      return isTaskSuspended(row.suspension) ? 1 : 0
    case 'views':
      return row.views ?? 0
    case 'posted':
      return row.createdAt ? String(row.createdAt) : null
    case 'date':
      return row.datetime?.date || null
    default:
      return ''
  }
}

export function taskListPath(
  filters: Partial<TaskListFilters> = {},
): string {
  const next = { ...EMPTY_FILTERS, ...filters }
  const params = new URLSearchParams()
  setParam(params, 'q', next.q)
  if (next.status !== 'ALL') params.set('status', next.status)
  const suspended = triStateToParam(next.suspended)
  if (suspended) params.set('suspended', suspended)
  setParam(params, 'category', next.category)
  setParam(params, 'poster', next.poster)
  if (next.budgetMin != null) params.set('budgetMin', String(next.budgetMin))
  if (next.budgetMax != null) params.set('budgetMax', String(next.budgetMax))
  if (next.budgetType !== 'ALL') params.set('budgetType', next.budgetType)
  setParam(params, 'from', next.from)
  setParam(params, 'to', next.to)
  if (next.bbox) setParam(params, 'bbox', bboxToParam(next.bbox))
  if (next.view === 'map') params.set('view', 'map')
  setParam(params, 'after', next.after)
  if (next.first !== DEFAULT_TABLE_PAGE_SIZE) {
    params.set('first', String(next.first))
  }
  setParam(params, 'sort', next.sort)
  if (next.sort && next.dir !== 'desc') params.set('dir', next.dir)
  const qs = params.toString()
  return qs ? `${TASKS_PATH}?${qs}` : TASKS_PATH
}

/** The filters the bar owns. The view, the page and the order are not in it. */
export function taskFilterKey(filters: TaskListFilters): string {
  return taskListPath({
    ...filters,
    view: 'list',
    after: '',
    first: DEFAULT_TABLE_PAGE_SIZE,
    sort: '',
  })
}

function money(amount: number | null): string {
  return amount === null ? '' : moneyWords(amount)
}

/** What is on in each filter of the bar. The search says so itself. */
export function taskFiltersOn(filters: TaskListFilters) {
  const { status, suspended, category, poster, budgetType } = filters
  const { budgetMin, budgetMax, bbox } = filters
  return {
    status: filterOn(
      [status === 'ALL' ? null : taskStatusLabel(status), 'status'],
      [suspended === 'all' ? null : suspendedWords(suspended), 'suspended'],
    ),
    category: filterOn([category || null, 'category']),
    budget: filterOn(
      [rangeWords(money(budgetMin), money(budgetMax)), 'budgetMin', 'budgetMax'],
      [
        budgetType === 'ALL' ? null : taskBudgetTypeLabel(budgetType).toLowerCase(),
        'budgetType',
      ],
    ),
    poster: filterOn([poster ? `“${poster}”` : null, 'poster']),
    posted: filterOn([dayRange(filters.from, filters.to), 'from', 'to']),
    area: filterOn([bbox ? 'this area' : null, 'bbox']),
  }
}

function suspendedWords(suspended: TriState): string {
  return suspended === 'yes' ? 'suspended' : 'not suspended'
}

/** The column that shows the API's own order, newest first. */
export const TASKS_OWN_ORDER = 'posted'

/** What the list can be put in order by, where the columns have no room. */
export const TASK_ORDERS: readonly ListOrder[] = [
  { label: 'Newest first', sort: 'posted', dir: 'desc' },
  { label: 'Oldest first', sort: 'posted', dir: 'asc' },
  { label: 'Soonest job first', sort: 'date', dir: 'asc' },
  { label: 'Highest budget first', sort: 'budget', dir: 'desc' },
  { label: 'Most views first', sort: 'views', dir: 'desc' },
  { label: 'Title, A to Z', sort: 'title', dir: 'asc' },
]

/** Under the map: how many of the tasks in the list are on it. */
export function mapSummary({
  placed,
  shown,
  isFirst,
  hasMore,
}: {
  placed: number
  /** With a place or without. */
  shown: number
  /** The first page of the list. */
  isFirst: boolean
  hasMore: boolean
}): string {
  if (shown === 0) return 'No tasks to show.'
  if (placed === 0) return 'None of these tasks has a place on the map.'
  const what = !isFirst
    ? `${countWords(shown, 'task')} on this page`
    : hasMore
      ? `The ${shown} newest tasks`
      : countWords(shown, 'task')
  const none = shown - placed
  return none > 0 ? `${what}, ${none} with no place yet` : what
}
