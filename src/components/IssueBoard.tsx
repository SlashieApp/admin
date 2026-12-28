import { MessageSquare } from 'lucide-react'

import { StateWord } from '@/components/StateWord'
import { countWords, shortDay } from '@/lib/dossier'
import {
  boardColumns,
  labelColor,
  type Issue,
  type IssueFilters,
} from '@/lib/issues'

/** One column for each state. They are read from left to right, and scroll there. */
export function IssueBoard({
  issues,
  state,
}: {
  /** Null until they are there. */
  issues: readonly Issue[] | null
  state: IssueFilters['state']
}) {
  return (
    <div
      className="board"
      role="region"
      aria-label="Issue board"
      aria-busy={issues === null || undefined}
      tabIndex={0}
    >
      {boardColumns(issues ?? [], state).map((column) => (
        <section
          key={column.value}
          className="board-column"
          aria-labelledby={`column-${column.value}`}
        >
          <h2 id={`column-${column.value}`}>
            <StateWord tone={column.tone}>{column.label}</StateWord>
            {issues ? (
              <span className="tab-count">{column.issues.length}</span>
            ) : null}
          </h2>
          {issues === null ? (
            <div className="skeleton-card" />
          ) : column.issues.length > 0 ? (
            <ul>
              {column.issues.map((issue) => (
                <IssueCard key={issue.id} issue={issue} />
              ))}
            </ul>
          ) : (
            <p className="board-none">None</p>
          )}
        </section>
      ))}
    </div>
  )
}

function IssueCard({ issue }: { issue: Issue }) {
  const { id, labels, assignees, comments, updatedAt, isNotPlanned } = issue
  return (
    <li className="board-card">
      <p className="issue-id">
        <span>{id}</span>
        <span>{shortDay(updatedAt)}</span>
      </p>
      <IssueLink issue={issue} />
      {isNotPlanned ? <StateWord tone="off">Not planned</StateWord> : null}
      <IssueLabels labels={labels} />
      <p className="board-foot">
        <span>{assignees.join(', ') || 'No one'}</span>
        {comments > 0 ? (
          <span>
            <MessageSquare size={13} aria-hidden />
            <span aria-hidden>{comments}</span>
            <span className="visually-hidden">
              {countWords(comments, 'comment')}
            </span>
          </span>
        ) : null}
      </p>
    </li>
  )
}

/** The title, which opens the issue in GitHub. It covers all of its card or row. */
export function IssueLink({ issue: { title, url } }: { issue: Issue }) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="row-name"
    >
      {title}
      <span className="visually-hidden"> (opens GitHub)</span>
    </a>
  )
}

export function IssueLabels({ labels }: { labels: Issue['labels'] }) {
  if (labels.length === 0) return null
  return (
    <ul className="issue-labels" aria-label="Labels">
      {labels.map(({ name, color }) => (
        <li key={name}>
          <span
            aria-hidden
            style={{ background: labelColor(color) ?? undefined }}
          />
          {name}
        </li>
      ))}
    </ul>
  )
}
