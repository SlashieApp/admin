'use client'

import { ExternalLink, Mail, Phone, ShieldCheck } from 'lucide-react'
import Link from 'next/link'
import { useContext, useState } from 'react'

import type { MenuAction } from '@/components/ActionMenu'
import { CopyButton } from '@/components/CopyButton'
import {
  Facts,
  InboxPlace,
  ItemBar,
  ItemTop,
  LoadedPart,
  useDraft,
  useItemMenu,
} from '@/components/InboxItem'
import {
  CheckDateFields,
  NO_DATES,
  RecordButtons,
  useRecordCheck,
  type CheckDates,
} from '@/components/RecordCheck'
import { analyseWorkerApplication } from '@/lib/ai/questions'
import { displayName, inWords, shortDay, shortWhen } from '@/lib/dossier'
import {
  itemKey,
  itemSentAt,
  itemShow,
  itemState,
  type CheckItem,
} from '@/lib/inbox'
import { loadWorkerCheck, type WorkerCheck } from '@/lib/inboxData'
import { initials } from '@/lib/initials'
import { mailLink } from '@/lib/mailLink'
import {
  birthDateParts,
  codeToCheck,
  formatBirthDate,
  formatDay,
  formatShareCode,
  GOV_UK_CHECK,
  recordedMessage,
  RIGHT_TO_WORK_RECORDS,
  rightToWorkPanel,
  waitingCheck,
  type RecordableMethod,
} from '@/lib/rightToWork'
import { useOpenRow } from '@/lib/useOpenRow'

export type Recorded = {
  item: CheckItem
  passed: boolean
  /** What to say about it. */
  text: string
}

type Draft = CheckDates & {
  /** The code was copied and gov.uk was opened, so what is left is the result. */
  sawGovUk: boolean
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
                item={item}
                worker={worker}
                method={record.method}
                standing={panel.standing}
                note={panel.note}
                menu={menu}
                onRecorded={onRecorded}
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

function CheckSteps({
  item,
  worker,
  method,
  standing,
  note,
  menu,
  onRecorded,
}: {
  item: CheckItem
  worker: WorkerCheck
  method: RecordableMethod
  standing: boolean
  note: string
  menu: readonly MenuAction[]
  onRecorded: (result: Recorded) => void
}) {
  const [draft, change] = useDraft<Draft>(`${itemKey(item)}:${method}`, {
    ...NO_DATES,
    sawGovUk: false,
  })
  const verification = worker.worker?.verification
  const code = codeToCheck(verification?.rightToWork)
  const legalName = worker.worker?.legalName?.trim() || 'Not given'
  const name = displayName(worker)

  const recording = useRecordCheck({
    userId: worker.id,
    method,
    standing,
    dates: draft,
    onDates: change,
    onRecorded: (passed) => {
      // The next code they send is to be looked up again.
      change({ ...NO_DATES, sawGovUk: false })
      onRecorded({
        item: { ...item, result: passed ? 'passed' : 'failed' },
        passed,
        text: `${name}: ${recordedMessage({
          passed,
          taxDetailsComplete: verification?.taxDetails.complete ?? false,
        })}`,
      })
    },
  })

  return (
    <>
      <p className="muted">{note}</p>
      {method === 'SHARE_CODE' ? (
        <>
          <div className="inbox-look-up">
            {code ? (
              <div>
                <span className="inbox-look-up-name">Share code</span>
                <span className="mono">{formatShareCode(code)}</span>
                <CopyButton
                  value={code}
                  what="the share code"
                  className="btn btn-small"
                />
              </div>
            ) : null}
            <BirthDate value={worker.profile.dateOfBirth} />
          </div>
          <p className="meta">
            Legal name <strong>{legalName}</strong>
          </p>
          {code ? (
            <GovUkLink
              code={code}
              primary={!draft.sawGovUk}
              onOpened={() => change({ sawGovUk: true })}
            />
          ) : null}
        </>
      ) : (
        <>
          <Contact worker={worker} />
          <Facts
            facts={[
              ['Legal name', legalName],
              ['Date of birth', formatBirthDate(worker.profile.dateOfBirth)],
            ]}
          />
          <p className="inbox-rule">
            <ShieldCheck size={16} aria-hidden />
            {RIGHT_TO_WORK_RECORDS[method].rule}
          </p>
        </>
      )}
      <CheckDateFields recording={recording} />
      {recording.error ? (
        <p className="banner banner-error" role="alert">
          {recording.error}
        </p>
      ) : null}
      <ItemBar menu={menu}>
        <RecordButtons
          recording={recording}
          about={name}
          // For a share code the first thing to press is gov.uk.
          primary={method !== 'SHARE_CODE' || draft.sawGovUk}
        />
      </ItemBar>
    </>
  )
}

/** The way gov.uk asks for it: three numbers. */
function BirthDate({ value }: { value: unknown }) {
  const parts = birthDateParts(value)
  return (
    <div>
      <span className="inbox-look-up-name">
        {parts ? 'Date of birth: day, month, year' : 'Date of birth'}
      </span>
      {parts ? (
        <span className="mono inbox-birth">
          {parts.map((part, index) => (
            <span key={index}>{part}</span>
          ))}
        </span>
      ) : (
        <span>Not given</span>
      )}
    </div>
  )
}

function GovUkLink({
  code,
  primary,
  onOpened,
}: {
  code: string
  primary: boolean
  onOpened: () => void
}) {
  const { bar } = useContext(InboxPlace)
  const [said, setSaid] = useState('')

  async function copy() {
    try {
      await navigator.clipboard.writeText(code)
      setSaid('Copied the share code.')
    } catch {
      setSaid('Could not copy. Select the code and copy it instead.')
    }
  }

  return (
    <div className="inbox-buttons">
      <a
        href={GOV_UK_CHECK}
        className={primary ? 'btn btn-primary' : 'btn'}
        target="_blank"
        rel="noreferrer"
        onClick={() => {
          void copy()
          onOpened()
          // What comes next, on the way back from gov.uk: the result.
          bar?.querySelector('button')?.focus()
        }}
      >
        <ExternalLink size={16} aria-hidden />
        Copy the code and open gov.uk
      </a>
      <span className="meta" role="status">
        {said}
      </span>
    </div>
  )
}

/** The worker has to show the passport, so they are written to or phoned. */
function Contact({ worker }: { worker: WorkerCheck }) {
  const phone =
    worker.profile.contactNumber?.trim() ||
    worker.worker?.profile.contactNumber?.trim()
  return (
    <div className="inbox-buttons">
      <a href={mailLink(worker.email)} className="btn">
        <Mail size={16} aria-hidden />
        <span className="inbox-cut">{worker.email}</span>
      </a>
      {phone ? (
        <a href={`tel:${phone.replace(/[^\d+]/g, '')}`} className="btn">
          <Phone size={16} aria-hidden />
          {phone}
        </a>
      ) : null}
    </div>
  )
}
