import { describe, expect, it } from 'vitest'

import {
  boardColumns,
  issueFilterKey,
  issueFilters,
  issueFiltersFromForm,
  issuesPath,
  issueStateWords,
  labelColor,
  parseIssueFilters,
  shownIssues,
  sortIssues,
  type Issue,
  type IssueBoard,
} from './issues'

function issue(id: string, more: Partial<Issue> = {}): Issue {
  const [repo = '', number = '0'] = id.split('#')
  return {
    id,
    repo,
    number: Number(number),
    title: `Example ${number}`,
    url: `https://github.com/example/${repo}/issues/${number}`,
    column: 'TODO',
    isNotPlanned: false,
    labels: [],
    assignees: [],
    comments: 0,
    updatedAt: '2026-12-20T10:00:00Z',
    closedAt: null,
    ...more,
  }
}

const at = (address: string) =>
  parseIssueFilters(new URL(address, 'https://a.example').searchParams)

const BUG = { name: 'bug', color: 'd73a4a' }
const ISSUES = [
  issue('web#12', { labels: [BUG], assignees: ['wren'], title: 'Map is slow' }),
  issue('api#3', { column: 'BLOCKED', assignees: ['mika', 'wren'] }),
  issue('web#9', { column: 'DONE', isNotPlanned: true, updatedAt: '2026-12-24T10:00:00Z' }),
]
const BOARD: IssueBoard = {
  issues: ISSUES,
  repos: ['admin', 'api', 'web'],
  isCut: false,
  fetchedAt: '2026-12-28T10:00:00Z',
}
const shown = (address: string) =>
  shownIssues(ISSUES, at(address)).map((one) => one.id)

describe('the address of the issues', () => {
  it('holds the filters, the view and the order', () => {
    const path =
      '/issues?q=slow&repo=web&label=bug&assignee=wren&state=TODO&view=list&sort=state&dir=asc'
    expect(issuesPath(at(path))).toBe(path)
    expect(issuesPath(at('/issues'))).toBe('/issues')
    expect(issueFilterKey(at(path))).toBe(
      '/issues?q=slow&repo=web&label=bug&assignee=wren&state=TODO',
    )
  })

  it('leaves out a state or a view that does not exist', () => {
    expect(issuesPath(at('/issues?state=LATER&view=map'))).toBe('/issues')
  })

  it('changes only what was changed in the bar', () => {
    const data = new FormData()
    data.set('repo', 'api')
    expect(issuesPath(issueFiltersFromForm(data, at('/issues?label=bug')))).toBe(
      '/issues?repo=api&label=bug',
    )
  })
})

describe('shownIssues', () => {
  it.each([
    ['/issues', ['web#12', 'api#3', 'web#9']],
    ['/issues?repo=web', ['web#12', 'web#9']],
    ['/issues?label=bug', ['web#12']],
    ['/issues?assignee=wren', ['web#12', 'api#3']],
    ['/issues?assignee=no+one', ['web#9']],
    ['/issues?state=DONE', ['web#9']],
    ['/issues?q=%2312', ['web#12']],
    ['/issues?q=slow+MAP', ['web#12']],
    ['/issues?q=slow&repo=api', []],
  ])('%s', (address, ids) => {
    expect(shown(address)).toEqual(ids)
  })
})

describe('the filters of the bar', () => {
  const words = (address: string) =>
    issueFilters(at(address), BOARD).flatMap((filter) =>
      filter.on.map((part) => `${filter.name}: ${part.words}`),
    )

  it('offers what is on the board, each once', () => {
    const options = issueFilters(at('/issues'), BOARD).map(({ fields: [field] }) =>
      field?.kind === 'choice' ? field.options.map((one) => one.label) : [],
    )
    expect(options).toEqual([
      ['admin', 'api', 'web'],
      ['bug'],
      ['No one', 'mika', 'wren'],
      ['To do', 'In progress', 'Blocked', 'In review', 'Done'],
    ])
  })

  it('says what is on, also before the board is there', () => {
    expect(words('/issues?state=IN_REVIEW&assignee=no+one')).toEqual([
      'Assignee: No one',
      'State: In review',
    ])
    const [repo] = issueFilters(at('/issues?repo=old'), null)
    expect(repo?.on[0]?.words).toBe('old')
    expect(repo?.fields[0]).toMatchObject({ options: [{ value: 'old' }] })
  })
})

describe('the board', () => {
  it('has every column, also an empty one', () => {
    expect(
      boardColumns(ISSUES, '').map(({ label, issues }) => `${label} ${issues.length}`),
    ).toEqual(['To do 1', 'In progress 0', 'Blocked 1', 'In review 0', 'Done 1'])
    expect(boardColumns(ISSUES, 'BLOCKED').map((one) => one.value)).toEqual(['BLOCKED'])
  })

  it('does not call an issue done that nobody did', () => {
    expect(issueStateWords(ISSUES[2]!)).toEqual({ words: 'Not planned', tone: 'off' })
    expect(issueStateWords(ISSUES[1]!)).toEqual({ words: 'Blocked', tone: 'bad' })
  })

  it('takes only a colour for a colour', () => {
    expect(labelColor('d73a4a')).toBe('#d73a4a')
    expect(labelColor('red;background:url(x)')).toBeNull()
  })
})

describe('sortIssues', () => {
  const order = (sort: string, dir: 'asc' | 'desc') =>
    sortIssues(ISSUES, { sort, dir }).map((one) => one.id)

  it('keeps the order it came in until someone asks for another', () => {
    expect(order('', 'desc')).toEqual(['web#12', 'api#3', 'web#9'])
    expect(order('updated', 'desc')[0]).toBe('web#9')
    expect(order('state', 'asc')).toEqual(['web#12', 'api#3', 'web#9'])
    expect(order('issue', 'asc')).toEqual(['api#3', 'web#9', 'web#12'])
    expect(order('assignee', 'asc')).toEqual(['api#3', 'web#12', 'web#9'])
  })
})
