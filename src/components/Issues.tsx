'use client'

import type { AdminIssueBoardQuery } from '@codegen/schema'
import { CircleDot, Columns3, List } from 'lucide-react'
import { useSearchParams } from 'next/navigation'
import { useMemo } from 'react'

import { DataTable, type DataColumn } from '@/components/DataTable'
import { FilterToolbar } from '@/components/FilterToolbar'
import { Header } from '@/components/Header'
import { IssueBoard, IssueLabels, IssueLink } from '@/components/IssueBoard'
import { LoadError } from '@/components/LoadError'
import { Segmented } from '@/components/Segmented'
import { StateWord } from '@/components/StateWord'
import { AdminIssueBoard } from '@/graphql/operations'
import { apolloClient } from '@/lib/apollo'
import { countWords, shortDay, shortWhen } from '@/lib/dossier'
import { showFilters } from '@/lib/filterForm'
import { codeWords } from '@/lib/githubErrors'
import {
  issueFilterKey,
  issueFilters,
  issueFiltersFromForm,
  ISSUES_OWN_ORDER,
  ISSUES_PATH,
  issuesPath,
  issueStateWords,
  ISSUE_ORDERS,
  parseIssueFilters,
  shownIssues,
  sortIssues,
  type Issue,
  type IssueBoard as Board,
  type IssueFilters,
} from '@/lib/issues'
import { sortInUse, sortToKeep } from '@/lib/listParams'
import { useOpenRow } from '@/lib/useOpenRow'

type View = IssueFilters['view']

const VIEWS: { value: View; label: string; icon: typeof List }[] = [
  { value: 'board', label: 'Board', icon: Columns3 },
  { value: 'list', label: 'List', icon: List },
]

/**
 * The issues of every Slashie repository, side by side or in a list. It only
 * shows them: an issue is changed in GitHub, where its card leads.
 */
export function Issues() {
  const params = useSearchParams()
  const filters = useMemo(() => parseIssueFilters(params), [params])
  const {
    row: board,
    loading,
    error,
    retry,
  } = useOpenRow({ id: 'issues', load: loadBoard })
  const shown = useMemo(
    () => board && sortIssues(shownIssues(board.issues, filters), filters),
    [board, filters],
  )

  function show(next: Partial<IssueFilters>) {
    showFilters(issuesPath({ ...filters, ...next }))
  }

  const isList = filters.view === 'list'
  const filterKey = issueFilterKey(filters)
  const isFiltered = filterKey !== ISSUES_PATH
  const other = VIEWS.find((view) => view.value !== filters.view) ?? VIEWS[0]!
  const count = countWords(shown?.length ?? 0, 'issue')
  const clear = isFiltered ? (
    <button
      type="button"
      className="btn"
      onClick={() => {
        const { view, sort, dir } = filters
        showFilters(issuesPath({ view, sort, dir }))
      }}
    >
      Clear the filters
    </button>
  ) : null
  const none = isFiltered ? 'No issues for this filter.' : 'No issues yet.'

  return (
    <section className="stack">
      <Header
        title="Issues"
        hasSearch
        actions={
          <>
            <Segmented
              label="View"
              value={filters.view}
              options={VIEWS}
              onChange={(view) => show({ view })}
              className="not-on-phone"
            />
            <button
              type="button"
              className="round on-phone"
              aria-label={isList ? 'Show the board' : 'Show the list'}
              onClick={() => show({ view: other.value })}
            >
              <other.icon size={18} aria-hidden />
            </button>
          </>
        }
      />

      <FilterToolbar
        label="Issues"
        value={filterKey}
        read={(data) => {
          const next = issueFiltersFromForm(data, filters)
          return { value: issueFilterKey(next), path: issuesPath(next) }
        }}
        search={{ name: 'q', value: filters.q, label: 'Title or number' }}
        filters={issueFilters(filters, board)}
        result={shown ? `Show ${count}` : 'Show the issues'}
      />

      {isList ? (
        <DataTable
          name="issues"
          label="Issues"
          rows={shown}
          columns={COLUMNS}
          rowKey={(issue) => issue.id}
          order={sortInUse(filters, ISSUES_OWN_ORDER)}
          orders={ISSUE_ORDERS}
          onOrder={(next) => show(sortToKeep(next, ISSUES_OWN_ORDER))}
          count={count}
          loading={loading}
          isOld={false}
          error={error && codeWords(error)}
          onRetry={retry}
          empty={{ icon: CircleDot, words: none, action: clear }}
          openedKey={null}
          footer={null}
        />
      ) : error ? (
        <LoadError onRetry={retry}>
          The issues could not be loaded. {codeWords(error)}
        </LoadError>
      ) : shown?.length === 0 ? (
        <div className="card list-empty">
          <CircleDot size={24} aria-hidden />
          <p>{none}</p>
          {clear}
        </div>
      ) : (
        <IssueBoard issues={shown} state={filters.state} />
      )}

      {board ? <BoardNote board={board} count={count} /> : null}
    </section>
  )
}

function BoardNote({ board, count }: { board: Board; count: string }) {
  return (
    <p className="meta">
      <span role="status">{count}</span>, read from GitHub{' '}
      {shortWhen(board.fetchedAt)}. Closed ones stay for 30 days.
      {board.isCut
        ? ' A repository has more issues than are read here, so the oldest are missing.'
        : ''}
    </p>
  )
}

const COLUMNS: DataColumn<Issue>[] = [
  {
    key: 'issue',
    header: 'Issue',
    sortKey: 'issue',
    render: (issue) => (
      <>
        <IssueLink issue={issue} />
        <span className="issue-id">{issue.id}</span>
      </>
    ),
  },
  {
    key: 'state',
    header: 'State',
    sortKey: 'state',
    render: (issue) => {
      const { words, tone } = issueStateWords(issue)
      return <StateWord tone={tone}>{words}</StateWord>
    },
  },
  {
    key: 'labels',
    header: 'Labels',
    render: (issue) => <IssueLabels labels={issue.labels} />,
  },
  {
    key: 'assignee',
    header: 'Assignee',
    sortKey: 'assignee',
    render: (issue) => issue.assignees.join(', ') || 'No one',
  },
  {
    key: 'updated',
    header: 'Changed',
    sortKey: 'updated',
    firstDir: 'desc',
    render: (issue) => shortDay(issue.updatedAt),
  },
]

async function loadBoard(): Promise<Board | null> {
  const { data } = await apolloClient.query<AdminIssueBoardQuery>({
    query: AdminIssueBoard,
    fetchPolicy: 'no-cache',
  })
  return data?.adminIssueBoard ?? null
}
