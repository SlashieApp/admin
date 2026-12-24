'use client'

import { Mail } from 'lucide-react'
import Link from 'next/link'
import { useContext } from 'react'

import { Facts } from '@/components/Card'
import { CheckSteps } from '@/components/CheckSteps'
import {
  InboxPlace,
  ItemBar,
  ItemTop,
  LoadedPart,
  useItemMenu,
} from '@/components/InboxItem'
import { analyseWorkerApplication } from '@/lib/ai/questions'
import { displayName, inWords, shortDay, shortWhen } from '@/lib/dossier'
import {
  itemSentAt,
  itemShow,
  itemState,
  type CheckItem,
} from '@/lib/inbox'
import { loadWorkerCheck, type WorkerCheck } from '@/lib/inboxData'
import { initials } from '@/lib/initials'
import { mailLink } from '@/lib/mailLink'
import {
  formatDay,
  recordedMessage,
  rightToWorkPanel,
  waitingCheck,
} from '@/lib/rightToWork'
import { useOpenRow } from '@/lib/useOpenRow'

export type Recorded = {
  item: CheckItem
  passed: boolean
  /** What to say about it. */
  text: string
}

/**
 * One worker's right to work check in the Inbox. The share code and the date of
 * birth are read for this one worker only, once it is open: the list has
 * neither (BE-174).
 */
export function CheckDetail({
  item,
  onRecorded,
}: {
  item: CheckItem
  onRecorded: (result: Recorded) => void
}) {
  const { bar } = useContext(InboxPlace)
  const part = useOpenRow<WorkerCheck>({
    id: item.row.id,
    load: loadWorkerCheck,
  })
  // The list knows enough to say whose check it is while the rest is read.
  const row = part.row ?? item.row
  const name = displayName(row)
  const check = row.worker?.verification?.rightToWork
  const waits = waitingCheck(check)
  const sent = itemSentAt(item)
  const isSettled = itemShow({ ...item, row }) === 'settled'
  const panel = rightToWorkPanel(check)
  // A provider sends its own result, so there is nothing to record then.
  const record = panel.record?.direct ? null : panel.record

  const menu = useItemMenu(
    item,
    analyseWorkerApplication({ id: row.id, name }),
    [
      {
        label: `Write to ${name}`,
        icon: Mail,
        href: mailLink(row.email),
      },
    ],
  )

  return (
    <>
      <ItemTop item={{ ...item, row }}>
        {[
          panel.check?.label,
          sent && waits
            ? `${waits.sentLabel.toLowerCase()} ${shortWhen(sent)}`
            : null,
        ]
          .filter(Boolean)
          .join(' · ')}
      </ItemTop>
      <div className="inbox-who">
        <span className="avatar" aria-hidden>
          {initials(name)}
        </span>
        <div>
          <h2>{name}</h2>
          <p className="muted">
            {[
              inWords(row.worker?.primaryCategory),
              part.row?.worker?.serviceAreaLabel,
              row.createdAt ? `joined ${shortDay(row.createdAt)}` : null,
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>
      </div>
      <div className="inbox-box">
        <LoadedPart
          part={part}
          loading="Loading the check…"
          failed="This check could not be loaded."
          gone="This account is gone."
        >
          {(worker) =>
            isSettled ? (
              <CheckResult item={item} worker={worker} />
            ) : record ? (
              <CheckSteps
                // Another kind of check is another form.
                key={record.method}
                worker={worker}
                method={record.method}
                standing={panel.standing}
                note={panel.note}
                foot={() => bar}
                layout={(steps, buttons) => (
                  <>
                    {steps}
                    <ItemBar menu={menu}>{buttons}</ItemBar>
                  </>
                )}
                onRecorded={(passed, text) =>
                  onRecorded({
                    item: { ...item, result: passed ? 'passed' : 'failed' },
                    passed,
                    text,
                  })
                }
              />
            ) : (
              <p>{panel.note}</p>
            )
          }
        </LoadedPart>
      </div>
      <p>
        <Link href={`/users/${row.id}`} className="inline-link">
          Open the person page
        </Link>
      </p>
      {isSettled ? (
        <ItemBar>
          <span className="inbox-state">
            {itemState({ ...item, row })}.
            {item.result || check?.checkedAt
              ? ' A recorded result cannot be taken back.'
              : null}
          </span>
        </ItemBar>
      ) : record && part.row ? null : (
        // The steps bring their own buttons, once there is something to do.
        <ItemBar menu={menu} />
      )}
    </>
  )
}

/** What is on record. There is nothing to press: a result stays. */
function CheckResult({
  item: { result },
  worker,
}: {
  item: CheckItem
  worker: WorkerCheck
}) {
  const verification = worker.worker?.verification
  const check = verification?.rightToWork
  return (
    <>
      <p>
        {result
          ? recordedMessage({
              passed: result === 'passed',
              taxDetailsComplete: verification?.taxDetails.complete ?? false,
            })
          : rightToWorkPanel(check).note}
      </p>
      {check?.checkedAt ? (
        <Facts
          facts={[
            ['Checked', formatDay(check.checkedAt)],
            [
              'Right ends',
              check.expiresAt
                ? formatDay(check.expiresAt)
                : check.status === 'VERIFIED'
                  ? 'No time limit'
                  : 'None on file',
            ],
          ]}
        />
      ) : null}
    </>
  )
}
