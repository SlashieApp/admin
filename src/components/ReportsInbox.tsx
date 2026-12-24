'use client'

import { ExternalLink, Eye, Mail, Undo2 } from 'lucide-react'
import Link from 'next/link'
import { useCallback, useState, type ReactNode } from 'react'

import { ActionResult, type Result } from '@/components/ActionResult'
import { Facts } from '@/components/Card'
import { ConfirmAction } from '@/components/ConfirmAction'
import { EmailText } from '@/components/EmailText'
import {
  BarButton,
  ItemBar,
  ItemTop,
  LoadedPart,
  Said,
  useItemMenu,
} from '@/components/InboxItem'
import { StateWord } from '@/components/StateWord'
import { AdminSetTaskSuspended, AdminSetUserDisabled } from '@/graphql/operations'
import { analyseReport } from '@/lib/ai/questions'
import { apolloClient } from '@/lib/apollo'
import {
  countWords,
  displayName,
  inWords,
  shortDay,
  shortWhen,
  type Named,
} from '@/lib/dossier'
import { graphqlErrorMessage } from '@/lib/graphqlErrors'
import { itemShow, itemState, itemTitle, type ReportItem } from '@/lib/inbox'
import { mailLink } from '@/lib/mailLink'
import {
  countOtherReports,
  loadReportedReview,
  loadReportedTask,
  loadReportedUser,
  loadReportedWorker,
  setReviewHidden,
  type ReportedPerson,
  type ReportedReview,
  type ReportedTask,
} from '@/lib/reportInbox'
import {
  reporterHref,
  reporterLabel,
  reportHeading,
  reportReasonLabel,
  type ReportRow,
  type ReportStatus,
} from '@/lib/reports'
import {
  isSuspendedBySlashie,
  suspendTaskConfirm,
  taskSuspensionResult,
  unsuspendTaskConfirm,
  userDisabledConfirm,
  userDisabledResult,
} from '@/lib/suspension'
import { budgetWords } from '@/lib/taskBudget'
import { taskState, taskTone } from '@/lib/taskList'
import { useOpenRow } from '@/lib/useOpenRow'
import { accountState } from '@/lib/userList'
import {
  ReviewHiddenBy,
  type AdminSetTaskSuspendedMutation,
  type AdminSetUserDisabledMutation,
} from '@codegen/schema'

/** One report in the Inbox: who says what, and what is known about it. */
export function ReportDetail({
  item,
  saving,
  onStatus,
}: {
  item: ReportItem
  saving: boolean
  onStatus: (status: ReportStatus) => void
}) {
  const { row } = item
  const reporter = reporterLabel(row)
  const href = reporterHref(row)
  const words = row.details?.trim()
  const isSettled = itemShow(item) === 'settled'

  const menu = useItemMenu(
    item,
    analyseReport({
      id: row.id,
      targetType: row.targetType,
      title: itemTitle(item),
    }),
    [
      row.reporterEmail
        ? {
            label: `Write to ${reporter}`,
            icon: Mail,
            href: mailLink(row.reporterEmail),
          }
        : null,
      row.status === 'REVIEWED'
        ? {
            label: 'Mark as waiting',
            icon: Undo2,
            onChoose: () => onStatus('OPEN'),
          }
        : {
            label: 'Mark as reviewed',
            icon: Eye,
            onChoose: () => onStatus('REVIEWED'),
          },
      row.targetUrl
        ? {
            label: 'Open on slashie.app',
            icon: ExternalLink,
            href: row.targetUrl,
            outside: true,
          }
        : null,
    ],
  )

  const who = href ? (
    <Link href={href} className="inline-link">
      {reporter}
    </Link>
  ) : (
    reporter
  )

  return (
    <>
      <ItemTop item={item}>
        {reportReasonLabel(row.reason)} · sent {shortWhen(row.createdAt)}
      </ItemTop>
      <h2>{reportHeading(row)}</h2>
      {words ? (
        <Said who={<>{who} wrote</>} words={words} />
      ) : (
        <p className="muted">{who} sent this without a message.</p>
      )}
      <Reported row={row} />
      {isSettled ? null : (
        <p className="meta">
          Resolve a report once you have acted on it. Dismiss it when nothing is
          wrong. Neither one removes anything or suspends anyone.
        </p>
      )}
      {isSettled ? (
        <ItemBar>
          <span className="inbox-state">{itemState(item)}</span>
          <BarButton busy={saving} onPress={() => onStatus('OPEN')}>
            Put back in the inbox
          </BarButton>
        </ItemBar>
      ) : (
        <ItemBar menu={menu}>
          <BarButton
            letter="R"
            primary
            busy={saving}
            onPress={() => onStatus('ACTIONED')}
          >
            Resolve
          </BarButton>
          <BarButton
            letter="D"
            busy={saving}
            onPress={() => onStatus('DISMISSED')}
          >
            Dismiss
          </BarButton>
        </ItemBar>
      )}
    </>
  )
}

function Reported({ row }: { row: ReportRow }) {
  switch (row.targetType) {
    case 'USER':
    case 'WORKER':
      return <ReportedPersonPart row={row} />
    case 'TASK':
      return <ReportedTaskPart row={row} />
    case 'REVIEW':
      return <ReportedReviewPart row={row} />
    case 'MESSAGE':
      return <ReportedMessagePart row={row} />
  }
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="inbox-box">
      <h3>{title}</h3>
      {children}
    </section>
  )
}

const LOADING = 'Loading…'
const FAILED = 'This could not be loaded.'

/** Saves something at once, and keeps what came of it to say beside the button. */
function useSaving() {
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<Result | null>(null)
  /** `save` gives the words for when it worked. */
  async function run(save: () => Promise<string>) {
    setBusy(true)
    setResult(null)
    try {
      setResult({ tone: 'ok', text: await save() })
    } catch (err) {
      setResult({ tone: 'error', text: graphqlErrorMessage(err) })
    } finally {
      setBusy(false)
    }
  }
  return { busy, result, run }
}

function ReportedPersonPart({ row }: { row: ReportRow }) {
  const isWorker = row.targetType === 'WORKER'
  const part = useOpenRow<ReportedPerson>({
    id: row.targetId,
    load: isWorker ? loadReportedWorker : loadReportedUser,
  })
  return (
    <Part title={isWorker ? 'About this worker' : 'About this person'}>
      <LoadedPart
        part={part}
        loading={LOADING}
        failed={FAILED}
        gone="This account is gone."
      >
        {(person) => (
          <AboutPerson
            row={row}
            person={person}
            onDisabled={(disabled) =>
              part.replace((now) => ({ ...now, disabled }))
            }
          />
        )}
      </LoadedPart>
    </Part>
  )
}

function AboutPerson({
  row,
  person,
  onDisabled,
}: {
  row: ReportRow
  person: ReportedPerson
  onDisabled: (disabled: boolean) => void
}) {
  const { busy, result, run } = useSaving()
  const account = accountState(person)
  const { worker } = person

  async function setDisabled(disabled: boolean) {
    const answer = await apolloClient.mutate<AdminSetUserDisabledMutation>({
      mutation: AdminSetUserDisabled,
      variables: { id: person.id, disabled },
    })
    const after = answer.data?.adminSetUserDisabled
    if (!after) throw new Error('The API did not send the person back.')
    onDisabled(after.disabled)
    return userDisabledResult(after.disabled)
  }

  return (
    <>
      <Facts
        facts={[
          [
            'Account',
            <StateWord key="account" tone={account.tone}>
              {account.words}
            </StateWord>,
          ],
          ['Email', <EmailText key="email" email={person.email} />],
          ['Joined', shortDay(person.createdAt)],
          worker
            ? ['Work', workWords(worker)]
            : ['Tasks posted', person.tasksPosted.length],
          ['Other reports', <OtherReports key="other" row={row} personId={person.id} />],
        ]}
      />
      <div className="button-row">
        <ConfirmAction
          danger={!person.disabled}
          label={person.disabled ? 'Re-enable this person' : 'Disable this person'}
          confirmLabel={person.disabled ? 'Re-enable account' : 'Disable account'}
          about={displayName(person)}
          confirmText={userDisabledConfirm(!person.disabled)}
          busy={busy}
          onConfirm={() => void run(() => setDisabled(!person.disabled))}
        />
        <Link href={`/users/${person.id}`} className="btn">
          Open the person page
        </Link>
      </div>
      <ActionResult result={result} />
    </>
  )
}

function workWords({
  primaryCategory,
  ratingSummary,
}: NonNullable<ReportedPerson['worker']>): string {
  const reviews = ratingSummary?.count ?? 0
  return [
    inWords(primaryCategory),
    reviews > 0
      ? `${(ratingSummary?.average ?? 0).toFixed(1)} from ${countWords(reviews, 'review')}`
      : 'no reviews yet',
  ]
    .filter(Boolean)
    .join(' · ')
}

function ReportedTaskPart({ row }: { row: ReportRow }) {
  const part = useOpenRow<ReportedTask>({
    id: row.targetId,
    load: loadReportedTask,
  })
  return (
    <Part title="About this task">
      <LoadedPart
        part={part}
        loading={LOADING}
        failed={FAILED}
        gone="This task is gone."
      >
        {(task) => (
          <AboutTask
            row={row}
            task={task}
            onSuspended={(suspension) =>
              part.replace((now) => ({ ...now, suspension }))
            }
          />
        )}
      </LoadedPart>
    </Part>
  )
}

function AboutTask({
  row,
  task,
  onSuspended,
}: {
  row: ReportRow
  task: ReportedTask
  onSuspended: (suspension: ReportedTask['suspension']) => void
}) {
  const { busy, result, run } = useSaving()
  const isSuspended = isSuspendedBySlashie(task.suspension)
  const { amount, unit } = budgetWords(task.budget)

  async function setSuspended(suspended: boolean) {
    const answer = await apolloClient.mutate<AdminSetTaskSuspendedMutation>({
      mutation: AdminSetTaskSuspended,
      variables: { id: task.id, suspended },
    })
    const after = answer.data?.adminSetTaskSuspended
    if (!after) throw new Error('The API did not send the task back.')
    onSuspended(after.suspension)
    return taskSuspensionResult(suspended, after.suspension)
  }

  return (
    <>
      <Facts
        facts={[
          [
            'Status',
            <StateWord key="status" tone={taskTone(task)}>
              {taskState(task)}
            </StateWord>,
          ],
          ['Posted by', <PersonLink key="poster" person={task.poster} />],
          ['Budget', `${amount} ${unit}`.trim()],
          [
            'Other reports',
            task.poster ? (
              <OtherReports key="other" row={row} personId={task.poster.id} />
            ) : (
              'Not known'
            ),
          ],
        ]}
      />
      <div className="button-row">
        <ConfirmAction
          danger={!isSuspended}
          label={isSuspended ? 'Unsuspend this task' : 'Suspend this task'}
          confirmLabel={isSuspended ? 'Unsuspend task' : 'Suspend task'}
          about={task.title}
          confirmText={
            isSuspended
              ? unsuspendTaskConfirm(task.suspension)
              : suspendTaskConfirm(task.suspension)
          }
          busy={busy}
          onConfirm={() => void run(() => setSuspended(!isSuspended))}
        />
        <Link href={`/tasks/${task.id}`} className="btn">
          Open the task page
        </Link>
      </div>
      <ActionResult result={result} />
    </>
  )
}

function ReportedReviewPart({ row }: { row: ReportRow }) {
  const part = useOpenRow<ReportedReview>({
    id: row.targetId,
    load: loadReportedReview,
  })
  return (
    <Part title="About this review">
      <LoadedPart
        part={part}
        loading={LOADING}
        failed={FAILED}
        gone="This review is gone."
      >
        {(found) => (
          <AboutReview
            row={row}
            found={found}
            onHidden={(review) =>
              part.replace((now) => ({
                ...now,
                review,
                hiddenBy: review.hiddenAt ? ReviewHiddenBy.Slashie : null,
              }))
            }
          />
        )}
      </LoadedPart>
    </Part>
  )
}

function AboutReview({
  row,
  found: { review, hiddenBy, author, subject },
  onHidden,
}: {
  row: ReportRow
  found: ReportedReview
  onHidden: (review: ReportedReview['review']) => void
}) {
  const { busy, result, run } = useSaving()
  const isHidden = Boolean(review.hiddenAt)
  const isTakenBack = hiddenBy === ReviewHiddenBy.Author
  const words = review.comment?.trim()

  async function setHidden(hidden: boolean) {
    onHidden(await setReviewHidden(review.id, hidden))
    return hidden
      ? 'Review hidden. It no longer counts in the rating.'
      : 'Review shown again. It counts in the rating again.'
  }

  return (
    <>
      <Facts
        facts={[
          ['Stars', `${review.stars} of 5`],
          ['Review left by', <PersonLink key="author" person={author} />],
          ['Review about', <PersonLink key="subject" person={subject} />],
          [
            'Shown to everyone',
            isHidden ? (
              <StateWord key="hidden" tone="bad">
                Hidden
              </StateWord>
            ) : (
              'Yes'
            ),
          ],
          [
            'Other reports',
            <OtherReports key="other" row={row} personId={review.authorUserId} />,
          ],
        ]}
      />
      {words ? (
        <Said who="What it says" words={words} />
      ) : (
        <p className="muted">It has stars only, and no words.</p>
      )}
      {isTakenBack ? (
        <p className="meta">
          The person who left it took it back, so it cannot be shown again from
          here.
        </p>
      ) : null}
      <div className="button-row">
        {isTakenBack ? null : (
          <ConfirmAction
            danger={!isHidden}
            label={isHidden ? 'Show this review again' : 'Hide this review'}
            confirmLabel={isHidden ? 'Show review' : 'Hide review'}
            about={`Review of ${review.stars} of 5`}
            confirmText={
              isHidden
                ? 'Show this review again? It goes back on the public page and counts in the rating again.'
                : 'Hide this review? It leaves the public page and no longer counts in the rating. You can show it again later.'
            }
            busy={busy}
            onConfirm={() => void run(() => setHidden(!isHidden))}
          />
        )}
        <Link href={`/tasks/${review.taskId}`} className="btn">
          Open the task page
        </Link>
      </div>
      <ActionResult result={result} />
    </>
  )
}

/** A chat stays private: the API sends what was reported and nothing else. */
function ReportedMessagePart({ row }: { row: ReportRow }) {
  const words = row.targetLabel?.trim()
  return (
    <Part title="The message">
      {words ? (
        <Said who="What was reported" words={words} />
      ) : (
        <p className="muted">This message is gone.</p>
      )}
      <p className="meta">
        Only the reported message is shown. The rest of the chat is not, and who
        wrote it is not known here.
      </p>
    </Part>
  )
}

function PersonLink({
  person,
}: {
  person: (Named & { id: string }) | null | undefined
}) {
  if (!person) return 'This account is gone'
  return (
    <Link href={`/users/${person.id}`} className="inline-link">
      {displayName(person)}
    </Link>
  )
}

/** How often else they, or it, were reported. */
function OtherReports({
  row: { id, targetId, targetType },
  personId,
}: {
  row: ReportRow
  personId: string
}) {
  const load = useCallback(
    (person: string) => countOtherReports({ id, targetId, targetType }, person),
    [id, targetId, targetType],
  )
  const { row: others, error, retry } = useOpenRow({ id: personId, load })
  if (error) {
    return (
      <button type="button" className="link-button" onClick={retry}>
        Not loaded. Try again
      </button>
    )
  }
  if (!others) return '…'
  if (others.count === 0) return 'None'
  return others.isCut ? `${others.count} or more` : others.count
}
