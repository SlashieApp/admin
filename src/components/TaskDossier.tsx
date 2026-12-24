'use client'

import {
  Ban,
  Copy,
  ExternalLink,
  Pencil,
  RotateCcw,
  Sparkles,
} from 'lucide-react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useLayoutEffect, useMemo, useRef, useState } from 'react'

import type { MenuAction } from '@/components/ActionMenu'
import { Card, PageNote, Strip } from '@/components/Card'
import { Question } from '@/components/ConfirmAction'
import { EmailText } from '@/components/EmailText'
import { Header } from '@/components/Header'
import { LoadError } from '@/components/LoadError'
import { MoreMenu } from '@/components/MoreMenu'
import { PersonLine } from '@/components/PersonLine'
import { taskDidPath, WhatTheyDid } from '@/components/PostHogAnalytics'
import { useOpened } from '@/components/QuickSearch'
import { RecordPart } from '@/components/RecordPart'
import { Rows } from '@/components/RowCard'
import { StateWord } from '@/components/StateWord'
import { TaskBookings } from '@/components/TaskBookings'
import { TaskEditForm } from '@/components/TaskEditForm'
import { TaskPhotos } from '@/components/TaskPhotos'
import { TimeLine } from '@/components/TimeLine'
import { UndoNotice } from '@/components/UndoNotice'
import { useAgent } from '@/lib/ai/agent'
import { analyseTask } from '@/lib/ai/questions'
import {
  activityFromDossier,
  countWords,
  displayName,
  moneyWords,
  shortWhen,
  type ActivityRow,
} from '@/lib/dossier'
import { showFilters } from '@/lib/filterForm'
import { graphqlErrorMessage } from '@/lib/graphqlErrors'
import { initials } from '@/lib/initials'
import { mailLink } from '@/lib/mailLink'
import { personPath, quoteState } from '@/lib/person'
import { publicTaskUrl } from '@/lib/publicLinks'
import { taskHit } from '@/lib/quickSearch'
import {
  ACCOUNT_DISABLED_LABEL,
  SUSPENDED_TASK_NOTICE,
  isSuspendedBySlashie,
  suspendTaskConfirm,
  suspensionSentence,
  taskSuspensionResult,
  unsuspendTaskConfirm,
} from '@/lib/suspension'
import { budgetWords, paymentMethodsLabel } from '@/lib/taskBudget'
import {
  loadTask,
  loadTaskPhotos,
  setTaskSuspended,
  type Dossier,
  type Quote,
  type Task,
} from '@/lib/taskData'
import { taskDescriptionText } from '@/lib/taskDescription'
import {
  parseTaskDossierTab,
  peopleOnTask,
  taskDossierPath,
  type TaskPerson,
} from '@/lib/taskDossier'
import { TASKS_PATH, taskState, taskTone, taskWhen } from '@/lib/taskList'
import { useIsCut } from '@/lib/useIsCut'
import { useOpenRow } from '@/lib/useOpenRow'
import { usePageTitle } from '@/lib/usePageTitle'
import { accountState } from '@/lib/userList'
import { useNotice } from '@/lib/useStatusChange'

const BACK = { href: TASKS_PATH, label: 'Tasks' }

type People = ReadonlyMap<string, TaskPerson>

type Photos = {
  row: readonly string[] | null
  error: string | null
  retry: () => void
}

/** One task: how it stands, what was asked, and all that came of it. */
export function TaskDossier({ taskId }: { taskId: string }) {
  const { row, loading, error, retry, reload, replace } = useOpenRow({
    id: taskId,
    load: loadTask,
  })
  // Asked at the same time as the rest, so they come about when that does.
  const photos = useOpenRow({ id: taskId, load: loadTaskPhotos })
  usePageTitle(row?.task.title)
  useOpened(row && taskHit({ ...row.task, poster: row.poster }))

  if (row) {
    return (
      <TaskPage
        dossier={row}
        photos={photos}
        onSaved={(task) => {
          replace((dossier) => ({ ...dossier, task }))
          // The log has one more line now.
          reload()
        }}
      />
    )
  }
  return (
    <section className="stack">
      <Header title="Task" back={BACK} />
      {error ? (
        <LoadError onRetry={retry}>
          This task could not be loaded. {error}
        </LoadError>
      ) : (
        <p className="muted">{loading ? 'Loading task…' : 'Task not found.'}</p>
      )}
    </section>
  )
}

function TaskPage({
  dossier,
  photos,
  onSaved,
}: {
  dossier: Dossier
  photos: Photos
  /** What the API sent back. */
  onSaved: (task: Task) => void
}) {
  const { task, poster, workers, quotes, orders, activity } = dossier
  const { id, title } = task
  const people = useMemo(
    () => peopleOnTask({ poster, workers, quotes }),
    [poster, workers, quotes],
  )
  const session = useAgent()
  const { notice, say, closeNotice, copy } = useNotice()
  const { ref: head, isCut } = useIsCut<HTMLHeadingElement>(title)
  const { opensForm, quotesCard, activityCard } = useOldTab(id)
  const [editing, setEditing] = useState(opensForm)
  const [asks, setAsks] = useState(false)
  const [suspending, setSuspending] = useState(false)

  const bySlashie = isSuspendedBySlashie(task.suspension)
  const byPoster = Boolean(task.suspension?.posterSuspended)

  async function toggleSuspended() {
    setSuspending(true)
    try {
      const saved = await setTaskSuspended(id, !bySlashie)
      onSaved(saved)
      say({
        tone: 'ok',
        text: taskSuspensionResult(!bySlashie, saved.suspension),
      })
    } catch (err) {
      say({ tone: 'error', text: graphqlErrorMessage(err) })
    } finally {
      setSuspending(false)
    }
  }

  function askToSuspend() {
    if (!suspending) setAsks(true)
  }

  const menu: MenuAction[] = [
    { label: 'Edit task', icon: Pencil, onChoose: () => setEditing(true) },
    {
      label: 'Open on slashie.app',
      icon: ExternalLink,
      href: publicTaskUrl(id),
      outside: true,
    },
    {
      label: 'Ask AI about this task',
      icon: Sparkles,
      onChoose: () => void session.analyse(analyseTask({ id, title })),
    },
    {
      label: 'Copy task id',
      icon: Copy,
      onChoose: () => void copy(id, 'task id'),
    },
    {
      label: bySlashie
        ? 'Unsuspend this task'
        : byPoster
          ? 'Suspend the task too'
          : 'Suspend this task',
      icon: bySlashie ? RotateCcw : Ban,
      apart: true,
      danger: !bySlashie,
      onChoose: askToSuspend,
    },
  ]

  return (
    <section className="stack">
      <Header
        title={title}
        titleRef={head}
        back={BACK}
        actions={
          <>
            <div className="head-wide">
              <a
                href={publicTaskUrl(id)}
                className="btn"
                target="_blank"
                rel="noreferrer"
              >
                <ExternalLink size={16} aria-hidden />
                Open on slashie.app
              </a>
              <button
                type="button"
                className="btn"
                aria-haspopup="dialog"
                onClick={() => setEditing(true)}
              >
                <Pencil size={16} aria-hidden />
                Edit
              </button>
              {/* With the poster's account disabled it is suspended already. */}
              {bySlashie || !byPoster ? (
                <button
                  type="button"
                  className={bySlashie ? 'btn' : 'btn btn-danger'}
                  aria-haspopup="dialog"
                  aria-disabled={suspending}
                  onClick={askToSuspend}
                >
                  {suspending
                    ? 'Updating…'
                    : bySlashie
                      ? 'Unsuspend'
                      : 'Suspend'}
                </button>
              ) : null}
            </div>
            <MoreMenu
              label="More for this task"
              actions={menu}
              autoFocus={opensForm}
            />
          </>
        }
      />
      {bySlashie || byPoster ? (
        <PageNote
          tone="danger"
          icon={Ban}
          title={suspensionSentence(task.suspension)}
        >
          {SUSPENDED_TASK_NOTICE}{' '}
          {byPoster && poster ? (
            <Link href={personPath(poster.id)} className="inline-link">
              Open {displayName(poster)}
            </Link>
          ) : null}
        </PageNote>
      ) : null}
      <FirstFacts task={task} poster={poster} />

      <div className="record">
        <RecordPart className="record-main">
          <Asked task={task} photos={photos} showTitle={isCut} />
          {orders.length ? (
            <TaskBookings
              bookings={orders}
              activity={activity}
              people={people}
            />
          ) : null}
          <Card
            title="Quotes"
            after={
              quotes.length ? (
                <span className="pill">{quotes.length}</span>
              ) : null
            }
            place={quotesCard}
          >
            <Quotes
              quotes={quotes}
              taskStatus={task.status}
              hasBooking={orders.length > 0}
            />
          </Card>
        </RecordPart>
        <RecordPart className="record-beside">
          <PostedBy poster={poster} />
          <Card title="What happened" place={activityCard}>
            <Happened activity={activity} people={people} />
          </Card>
          <Card
            title="What people did"
            after={
              // The API also says 0 when it could not count them.
              task.views ? (
                <span className="meta">
                  {countWords(task.views, 'view')} in 90 days
                </span>
              ) : null
            }
          >
            <WhatTheyDid path={taskDidPath(id)} />
          </Card>
        </RecordPart>
      </div>

      <TaskEditForm
        open={editing}
        task={task}
        onClose={() => setEditing(false)}
        onSaved={(saved) => {
          setEditing(false)
          onSaved(saved)
          say({ tone: 'ok', text: 'Saved.' })
        }}
      />
      <Question
        open={asks}
        about={title}
        text={
          bySlashie
            ? unsuspendTaskConfirm(task.suspension)
            : suspendTaskConfirm(task.suspension)
        }
        yes={bySlashie ? 'Unsuspend task' : 'Suspend task'}
        danger={!bySlashie}
        onYes={() => void toggleSuspended()}
        onClose={() => setAsks(false)}
      />
      <UndoNotice notice={notice} onClose={closeNotice} />
    </section>
  )
}

/** Opens the page at what a link from the time of the tabs asks for. */
function useOldTab(taskId: string) {
  const asked = useSearchParams().get('tab')
  const [tab] = useState(() => parseTaskDossierTab(asked))
  const quotesCard = useRef<HTMLElement>(null)
  const activityCard = useRef<HTMLElement>(null)

  useLayoutEffect(() => {
    if (tab === 'overview') return
    // Once: loaded again or passed on, this address is the task's own.
    showFilters(taskDossierPath(taskId), true)
    if (tab === 'admin') return
    const card = tab === 'quotes' ? quotesCard.current : activityCard.current
    card?.focus({ preventScroll: true })
    card?.scrollIntoView()
  }, [tab, taskId])

  return { opensForm: tab === 'admin', quotesCard, activityCard }
}

function FirstFacts({
  task,
  poster,
}: {
  task: Task
  poster: Dossier['poster']
}) {
  const { amount, unit } = budgetWords(task.budget)
  const { location } = task
  return (
    <Strip
      facts={[
        [
          'Status',
          <StateWord key="status" tone={taskTone(task)}>
            {taskState(task)}
          </StateWord>,
        ],
        ['Budget', `${amount} ${unit}`.trim()],
        ['When', taskWhen(task.datetime) || 'Not given'],
        ['Where', location?.address || location?.name || 'No place yet'],
        ['Payment', paymentMethodsLabel(task.paymentMethods) || 'Not given'],
        [
          'Posted by',
          poster ? (
            <Link
              key="poster"
              href={personPath(poster.id)}
              className="inline-link"
            >
              {displayName(poster)}
            </Link>
          ) : (
            'Not found'
          ),
        ],
      ]}
    />
  )
}

function Asked({
  task,
  photos,
  showTitle,
}: {
  task: Task
  photos: Photos
  /** Some of it is cut off in the head of the page. */
  showTitle: boolean
}) {
  const words = taskDescriptionText(task.description)
  return (
    <Card
      title="What they asked for"
      after={task.categories.map((category) => (
        <span key={category} className="pill">
          {category}
        </span>
      ))}
    >
      {/* A screen reader has read it all in the head. */}
      {showTitle ? (
        <p className="whole-title" aria-hidden>
          {task.title}
        </p>
      ) : null}
      <p className={words ? 'asked-words' : 'asked-words muted'}>
        {words || 'No description.'}
      </p>
      <TaskPhotos
        photos={photos.row}
        error={photos.error}
        onRetry={photos.retry}
      />
    </Card>
  )
}

function Quotes({
  quotes,
  taskStatus,
  hasBooking,
}: {
  quotes: readonly Quote[]
  taskStatus: string
  hasBooking: boolean
}) {
  return (
    <Rows
      label="Quotes for this task"
      none="No quotes yet."
      note={hasBooking ? undefined : 'No bookings yet.'}
      className="said-list is-priced"
      rows={quotes}
    >
      {({ worker, status, createdAt, workerSuspended, message, price }) => {
        const name = worker ? displayName(worker) : 'Unknown worker'
        return (
          <>
            <span className="avatar" aria-hidden>
              {initials(name)}
            </span>
            <div>
              <p className="said-who">
                {worker ? (
                  <Link href={personPath(worker.id)} className="inline-link">
                    {name}
                  </Link>
                ) : (
                  <strong>{name}</strong>
                )}
                <span className="meta">
                  {quoteState(status, taskStatus).words} · {shortWhen(createdAt)}
                </span>
                {workerSuspended ? (
                  <span className="pill pill-bad">{ACCOUNT_DISABLED_LABEL}</span>
                ) : null}
              </p>
              {message ? <p className="said-words">{message}</p> : null}
            </div>
            <span className="figure">
              {moneyWords(price?.amount, price?.currency)}
            </span>
          </>
        )
      }}
    </Rows>
  )
}

function PostedBy({ poster }: { poster: Dossier['poster'] }) {
  if (!poster) {
    return (
      <Card title="Posted by">
        <p className="card-none">The person who posted it could not be found.</p>
      </Card>
    )
  }
  const account = accountState(poster)
  return (
    <Card title="Posted by">
      <PersonLine
        id={poster.id}
        name={displayName(poster)}
        under={
          <a href={mailLink(poster.email)} className="quiet-link">
            <EmailText email={poster.email} />
          </a>
        }
        end={<StateWord tone={account.tone}>{account.words}</StateWord>}
      />
    </Card>
  )
}

function Happened({
  activity,
  people,
}: {
  activity: Dossier['activity']
  people: People
}) {
  const rows = activityFromDossier(activity, people)
  if (rows.length === 0) {
    return <p className="card-none">Nothing has happened on this task yet.</p>
  }
  return (
    <TimeLine
      label="What happened, newest first"
      items={rows.map((row) => ({
        id: row.id,
        title: row.title,
        body: row.body,
        note: <LogNote row={row} people={people} />,
      }))}
    />
  )
}

/** When it was, who did it, and who was told. */
function LogNote({ row, people }: { row: ActivityRow; people: People }) {
  const { at, by, to, kind } = row
  const told = new Intl.ListFormat('en-GB').format(to.map((one) => one.name))
  return (
    <>
      {shortWhen(at)}
      {by ? (
        <>
          , by{' '}
          {by.id && !people.has(by.id) ? (
            // Someone who is nowhere else on this page, such as an admin.
            <Link href={personPath(by.id)} className="inline-link">
              {by.name}
            </Link>
          ) : (
            by.name
          )}
        </>
      ) : null}
      {kind === 'timeline'
        ? ' · Log'
        : ` · Sent in Messages${told ? ` to ${told}` : ''}`}
    </>
  )
}
