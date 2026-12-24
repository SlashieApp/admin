'use client'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import type { ReactNode } from 'react'

import { LoadError } from '@/components/LoadError'
import { personDidPath, WhatTheyDid } from '@/components/PostHogAnalytics'
import { RowCard, SmallList } from '@/components/RowCard'
import { Count, Segmented, type TabCount } from '@/components/Segmented'
import { StateWord } from '@/components/StateWord'
import { inWords, moneyWords, newestFirst, shortDay } from '@/lib/dossier'
import { showFilters } from '@/lib/filterForm'
import { itemState } from '@/lib/inbox'
import { itemPath } from '@/lib/inboxAddress'
import { initials } from '@/lib/initials'
import {
  parsePersonTab,
  personPath,
  personTabs,
  quoteState,
  reviewAuthor,
  type PersonTab,
} from '@/lib/person'
import {
  loadReportsAbout,
  loadWorkerWork,
  QUOTES_READ,
  type Person,
  type WorkerWork,
} from '@/lib/personData'
import {
  reporterLabel,
  reportReasonLabel,
  reportTypeLabel,
  type ReportRow,
  type ReportStatus,
} from '@/lib/reports'
import type { StateTone } from '@/lib/stateTone'
import { isTaskSuspended } from '@/lib/suspension'
import { budgetWords } from '@/lib/taskBudget'
import { taskDossierPath } from '@/lib/taskDossier'
import { taskJobDay, taskStatusLabel, taskTone } from '@/lib/taskList'
import { useOpenRow } from '@/lib/useOpenRow'

/** What someone posted, quoted for and was told, and what they did. */
export function PersonTabs({ person }: { person: Person }) {
  const isWorker = Boolean(person.worker)
  const tab = parsePersonTab(useSearchParams().get('tab'), isWorker)
  // Read at once and not when a tab opens, as each tab says how many it has.
  const work = useOpenRow<WorkerWork>({
    id: isWorker ? person.id : null,
    load: loadWorkerWork,
  })
  const reports = useOpenRow({ id: person.id, load: loadReportsAbout })

  const quotes = work.row?.adminQuotes
  const counts: Record<PersonTab, ReactNode> = {
    tasks: <Count count={person.tasksPosted.length} />,
    quotes: (
      <Count
        count={countOf(work, quotes)}
        hasMore={quotes?.length === QUOTES_READ}
      />
    ),
    reviews: <Count count={countOf(work, work.row?.reviews)} />,
    reports: (
      <Count
        count={countOf(reports, reports.row?.items)}
        hasMore={Boolean(reports.row?.nextCursor)}
      />
    ),
    activity: null,
  }

  return (
    <div className="stack">
      <Segmented
        label="About this person"
        className={isWorker ? 'is-full is-many' : 'is-full'}
        value={tab}
        options={personTabs(isWorker).map((one) => ({
          ...one,
          count: counts[one.value],
        }))}
        // Back leads to where this person was opened, not through the tabs.
        onChange={(next) => showFilters(personPath(person.id, next), true)}
      />
      {tab === 'tasks' ? <Tasks tasks={person.tasksPosted} /> : null}
      {tab === 'quotes' ? (
        <Part part={work} failed="The quotes could not be loaded.">
          {({ adminQuotes }) => <Quotes quotes={adminQuotes} />}
        </Part>
      ) : null}
      {tab === 'reviews' ? (
        <Part part={work} failed="The reviews could not be loaded.">
          {(row) => <Reviews reviews={row.reviews} />}
        </Part>
      ) : null}
      {tab === 'reports' ? (
        <Part part={reports} failed="The reports could not be loaded.">
          {({ items, nextCursor }) => (
            <Reports reports={items} hasMore={Boolean(nextCursor)} />
          )}
        </Part>
      ) : null}
      {tab === 'activity' ? (
        <div className="card">
          <WhatTheyDid path={personDidPath(person.id, person.email)} />
        </div>
      ) : null}
    </div>
  )
}

function countOf(
  part: { error: string | null },
  rows: readonly unknown[] | undefined,
): TabCount {
  return rows ? rows.length : part.error ? 'failed' : null
}

/** What is in a tab, once it is read. */
function Part<T>({
  part,
  failed,
  children,
}: {
  part: { row: T | null; error: string | null; retry: () => void }
  failed: string
  children: (row: T) => ReactNode
}) {
  if (part.row) return children(part.row)
  if (part.error) {
    return (
      <LoadError onRetry={part.retry}>
        {failed} {part.error}
      </LoadError>
    )
  }
  return (
    <div className="card">
      <p className="card-none">Loading…</p>
    </div>
  )
}

function Tasks({ tasks }: { tasks: Person['tasksPosted'] }) {
  return (
    <SmallList
      label="Tasks they posted, newest first"
      none="No tasks yet."
      rows={newestFirst(tasks).map((task) => {
        const status = taskStatusLabel(task.status)
        const suspended = isTaskSuspended(task.suspension)
        const { amount, unit } = budgetWords(task.budget)
        return {
          id: task.id,
          href: `/tasks/${task.id}`,
          title: task.title,
          state: (
            <StateWord tone={taskTone(task)}>
              {suspended ? 'Suspended' : status}
            </StateWord>
          ),
          about: [
            suspended ? status : '',
            task.categories.map(inWords).join(', '),
            taskJobDay(task.datetime),
          ]
            .filter(Boolean)
            .join(' · '),
          end: (
            <>
              {amount} {unit ? <span className="unit">{unit}</span> : null}
            </>
          ),
        }
      })}
    />
  )
}

function Quotes({ quotes }: { quotes: WorkerWork['adminQuotes'] }) {
  return (
    <SmallList
      label="Quotes they sent, newest first"
      none="No quotes yet."
      note={
        quotes.length === QUOTES_READ
          ? `These are the newest ${QUOTES_READ}.`
          : undefined
      }
      rows={quotes.map((quote) => {
        const { words, tone } = quoteState(quote.status, quote.task.status)
        return {
          id: quote.id,
          href: taskDossierPath(quote.task.id, 'quotes'),
          title: quote.task.title,
          state: <StateWord tone={tone}>{words}</StateWord>,
          about: `Sent ${shortDay(quote.createdAt)}`,
          end: moneyWords(quote.price?.amount, quote.price?.currency),
        }
      })}
    />
  )
}

function Reviews({ reviews }: { reviews: WorkerWork['reviews'] }) {
  return (
    <RowCard
      label="Reviews people wrote about them, newest first"
      none="No reviews yet."
      note="A hidden review is not in this list. Its report in the Inbox can show it again."
      className="said-list"
      rows={reviews}
    >
      {(review) => {
        const name = reviewAuthor(review)
        return (
          <>
            <span className="avatar" aria-hidden>
              {initials(name)}
            </span>
            <div>
              <p className="said-who">
                {review.authorUserId ? (
                  <Link
                    href={`/users/${review.authorUserId}`}
                    className="inline-link"
                  >
                    {name}
                  </Link>
                ) : (
                  <strong>{name}</strong>
                )}
                <span className="meta">
                  {review.stars} of 5 · {shortDay(review.createdAt)}
                </span>
              </p>
              <p className={review.comment ? undefined : 'muted'}>
                {review.comment || 'No words, only stars.'}
              </p>
            </div>
          </>
        )
      }}
    </RowCard>
  )
}

/** Open waits for us. Reviewed was seen and is not settled yet. */
const REPORT_TONES: Record<ReportStatus, StateTone> = {
  OPEN: 'warn',
  REVIEWED: 'open',
  ACTIONED: 'done',
  DISMISSED: 'off',
}

function Reports({
  reports,
  hasMore,
}: {
  reports: readonly ReportRow[]
  hasMore: boolean
}) {
  return (
    <SmallList
      label="Reports about them, newest first"
      none="No reports."
      note={
        hasMore
          ? `These are the newest ${reports.length}. The Inbox has them all.`
          : 'About them, and about what they posted or wrote.'
      }
      rows={reports.map((row) => ({
        id: row.id,
        href: itemPath('reports', row.id),
        title: reportReasonLabel(row.reason),
        state: (
          <StateWord tone={REPORT_TONES[row.status]}>
            {itemState({ kind: 'reports', row })}
          </StateWord>
        ),
        about: `${reportTypeLabel(row.targetType)} · from ${reporterLabel(row)}`,
        end: shortDay(row.createdAt),
      }))}
    />
  )
}
