import type { AdminIssueBoardQuery, AdminIssueColumn } from '@codegen/schema'

import {
  fieldReader,
  filterOn,
  type Choice,
  type FieldData,
  type Filter,
} from '@/lib/filterFields'
import {
  parseOptionalString,
  parseSortDir,
  setParam,
  sortRows,
  type ListOrder,
  type SortDir,
} from '@/lib/listParams'
import type { StateTone } from '@/lib/stateTone'

/** The GitHub issues of every Slashie repository. Read only. */
export const ISSUES_PATH = '/issues'

type Read = AdminIssueBoardQuery['adminIssueBoard']
export type IssueColumn = `${AdminIssueColumn}`
export type Issue = Omit<Read['issues'][number], 'column'> & {
  column: IssueColumn
}
export type IssueBoard = Omit<Read, 'issues'> & { issues: Issue[] }

export const ISSUE_COLUMNS: readonly {
  value: IssueColumn
  label: string
  tone: StateTone
}[] = [
  { value: 'TODO', label: 'To do', tone: 'draft' },
  { value: 'IN_PROGRESS', label: 'In progress', tone: 'open' },
  { value: 'BLOCKED', label: 'Blocked', tone: 'bad' },
  { value: 'IN_REVIEW', label: 'In review', tone: 'warn' },
  { value: 'DONE', label: 'Done', tone: 'done' },
]

/** Issues that nobody has taken. No GitHub name has a space in it. */
const NOBODY = 'no one'

export type IssueFilters = {
  q: string
  repo: string
  label: string
  assignee: string
  state: IssueColumn | ''
  view: 'board' | 'list'
  /** The list's order. The board's is always the last changed first. */
  sort: string
  dir: SortDir
}

const EMPTY: IssueFilters = {
  q: '',
  repo: '',
  label: '',
  assignee: '',
  state: '',
  view: 'board',
  sort: '',
  dir: 'desc',
}

function parseState(raw: string | null): IssueFilters['state'] {
  return ISSUE_COLUMNS.find((column) => column.value === raw)?.value ?? ''
}

export function parseIssueFilters(
  params: Pick<URLSearchParams, 'get'>,
): IssueFilters {
  return {
    q: parseOptionalString(params.get('q')),
    repo: parseOptionalString(params.get('repo')),
    label: parseOptionalString(params.get('label')),
    assignee: parseOptionalString(params.get('assignee')),
    state: parseState(params.get('state')),
    view: params.get('view') === 'list' ? 'list' : 'board',
    sort: parseOptionalString(params.get('sort')),
    dir: parseSortDir(params.get('dir')),
  }
}

export function issuesPath(filters: Partial<IssueFilters> = {}): string {
  const next = { ...EMPTY, ...filters }
  const params = new URLSearchParams()
  for (const key of ['q', 'repo', 'label', 'assignee', 'state'] as const) {
    setParam(params, key, next[key])
  }
  if (next.view === 'list') params.set('view', 'list')
  setParam(params, 'sort', next.sort)
  if (next.sort && next.dir !== 'desc') params.set('dir', next.dir)
  const query = params.toString()
  return query ? `${ISSUES_PATH}?${query}` : ISSUES_PATH
}

/** The filters the bar owns. The view and the order are not in it. */
export function issueFilterKey(filters: IssueFilters): string {
  return issuesPath({ ...filters, view: 'board', sort: '' })
}

export function issueFiltersFromForm(
  data: FieldData,
  current: IssueFilters,
): IssueFilters {
  const read = fieldReader(data)
  return {
    ...current,
    q: read('q', current.q, parseOptionalString),
    repo: read('repo', current.repo, parseOptionalString),
    label: read('label', current.label, parseOptionalString),
    assignee: read('assignee', current.assignee, parseOptionalString),
    state: read('state', current.state, parseState),
  }
}

/** The filters of the bar, with what there is on the board to choose from. */
export function issueFilters(
  { repo, label, assignee, state }: IssueFilters,
  board: IssueBoard | null,
): Filter[] {
  const issues = board?.issues ?? []
  const labels = issues.flatMap((issue) => issue.labels.map((one) => one.name))
  const people = issues.flatMap((issue) => issue.assignees)
  return [
    choice('repo', 'Repository', repo, named(board?.repos ?? [])),
    choice('label', 'Label', label, named(inOrder(labels))),
    choice('assignee', 'Assignee', assignee, [
      { value: NOBODY, label: 'No one' },
      ...named(inOrder(people)),
    ]),
    choice('state', 'State', state, ISSUE_COLUMNS),
  ]
}

function choice(
  name: string,
  label: string,
  value: string,
  known: readonly Choice[],
): Filter {
  const chosen = known.find((one) => one.value === value)
  // One from an old link stays in the menu, so it can be seen there.
  const options = value && !chosen ? [...named([value]), ...known] : known
  return {
    name: label,
    on: filterOn([value ? (chosen?.label ?? value) : null, name]),
    fields: [{ kind: 'choice', name, label, value, options }],
  }
}

function named(values: readonly string[]): Choice[] {
  return values.map((value) => ({ value, label: value }))
}

/** Each once, by name. */
function inOrder(names: readonly string[]): string[] {
  return [...new Set(names)].sort((a, b) =>
    a.localeCompare(b, 'en', { sensitivity: 'base' }),
  )
}

/** The state of one issue. Closed is not always done. */
export function issueStateWords({
  column,
  isNotPlanned,
}: Pick<Issue, 'column' | 'isNotPlanned'>): { words: string; tone: StateTone } {
  if (isNotPlanned) return { words: 'Not planned', tone: 'off' }
  const state = ISSUE_COLUMNS.find((one) => one.value === column)
  return { words: state?.label ?? column, tone: state?.tone ?? 'plain' }
}

/** The issues that the filters let through, in the order they came in. */
export function shownIssues(
  issues: readonly Issue[],
  { q, repo, label, assignee, state }: IssueFilters,
): Issue[] {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean)
  return issues.filter(
    (issue) =>
      (!repo || issue.repo === repo) &&
      (!label || issue.labels.some((one) => one.name === label)) &&
      (!assignee ||
        (assignee === NOBODY
          ? issue.assignees.length === 0
          : issue.assignees.includes(assignee))) &&
      (!state || issue.column === state) &&
      // `web#912`, `#912` and words of the title.
      words.every((word) =>
        `${issue.id} ${issue.title}`.toLowerCase().includes(word),
      ),
  )
}

/** The board: every column, also an empty one. One state is one column. */
export function boardColumns(issues: readonly Issue[], state: IssueFilters['state']) {
  return ISSUE_COLUMNS.filter((column) => !state || column.value === state).map(
    (column) => ({
      ...column,
      issues: issues.filter((issue) => issue.column === column.value),
    }),
  )
}

/** The column of the list that shows the order it comes in. */
export const ISSUES_OWN_ORDER = 'updated'

export const ISSUE_ORDERS: readonly ListOrder[] = [
  { sort: 'updated', dir: 'desc', label: 'Last changed first' },
  { sort: 'updated', dir: 'asc', label: 'Longest unchanged first' },
  { sort: 'state', dir: 'asc', label: 'By state' },
  { sort: 'issue', dir: 'asc', label: 'By repository' },
]

export function sortIssues(
  issues: Issue[],
  { sort, dir }: Pick<IssueFilters, 'sort' | 'dir'>,
): Issue[] {
  return sortRows(issues, sort, dir, (issue, key) => {
    switch (key) {
      case 'issue':
        return issue.id
      case 'state':
        return ISSUE_COLUMNS.findIndex((column) => column.value === issue.column)
      case 'assignee':
        return issue.assignees[0] ?? null
      default:
        return String(issue.updatedAt)
    }
  })
}

/** The colour of a label, as GitHub has it. Null for one that is no colour. */
export function labelColor(color: string): string | null {
  return /^[0-9a-f]{6}$/i.test(color) ? `#${color}` : null
}
