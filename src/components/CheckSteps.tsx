'use client'

import { ExternalLink, Mail, Phone, ShieldCheck } from 'lucide-react'
import { useState, type ReactNode } from 'react'

import { Facts } from '@/components/Card'
import { CopyButton } from '@/components/CopyButton'
import {
  CheckDateFields,
  NO_DATES,
  RecordButtons,
  useRecordCheck,
  type CheckDates,
} from '@/components/RecordCheck'
import { displayName } from '@/lib/dossier'
import { itemKey } from '@/lib/inbox'
import type { WorkerCheck } from '@/lib/inboxData'
import { mailLink, phoneLink } from '@/lib/mailLink'
import {
  birthDateParts,
  codeToCheck,
  formatBirthDate,
  formatShareCode,
  GOV_UK_CHECK,
  recordedMessage,
  RIGHT_TO_WORK_RECORDS,
  type RecordableMethod,
} from '@/lib/rightToWork'
import { useDraft } from '@/lib/useDraft'

type Draft = CheckDates & {
  /** The code was copied and gov.uk was opened, so what is left is the result. */
  sawGovUk: boolean
}

/**
 * What an admin does for one worker's check: look the code up or see the
 * passport, then record the result. It is in the Inbox and on the worker's own
 * page, and the dates typed in one are there in the other. `layout` puts the
 * steps and the two buttons in their places.
 */
export function CheckSteps({
  worker,
  method,
  standing,
  note,
  foot,
  layout,
  onRecorded,
}: {
  worker: WorkerCheck
  method: RecordableMethod
  standing: boolean
  note: string
  /** Where the buttons are, to go on to them from gov.uk. */
  foot: () => HTMLElement | null
  layout: (steps: ReactNode, buttons: ReactNode) => ReactNode
  /** `text` says what was recorded. */
  onRecorded: (passed: boolean, text: string) => void
}) {
  const [draft, change] = useDraft<Draft>(
    `${itemKey({ kind: 'checks', row: worker })}:${method}`,
    { ...NO_DATES, sawGovUk: false },
  )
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
      onRecorded(
        passed,
        `${name}: ${recordedMessage({
          passed,
          taxDetailsComplete: verification?.taxDetails.complete ?? false,
        })}`,
      )
    },
  })

  return layout(
    <>
      <p className="muted">{note}</p>
      {method === 'SHARE_CODE' ? (
        <>
          <div className="look-up">
            {code ? (
              <div>
                <span className="look-up-name">Share code</span>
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
              onOpened={() => {
                change({ sawGovUk: true })
                // What comes next, on the way back from gov.uk: the result.
                foot()?.querySelector('button')?.focus()
              }}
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
          <p className="rule">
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
    </>,
    <RecordButtons
      recording={recording}
      about={name}
      // For a share code the first thing to press is gov.uk.
      primary={method !== 'SHARE_CODE' || draft.sawGovUk}
    />,
  )
}

/** The way gov.uk asks for it: three numbers. */
function BirthDate({ value }: { value: unknown }) {
  const parts = birthDateParts(value)
  return (
    <div>
      <span className="look-up-name">
        {parts ? 'Date of birth: day, month, year' : 'Date of birth'}
      </span>
      {parts ? (
        <span className="mono look-up-date">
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
    <div className="button-row">
      <a
        href={GOV_UK_CHECK}
        className={primary ? 'btn btn-primary' : 'btn'}
        target="_blank"
        rel="noreferrer"
        onClick={() => {
          void copy()
          onOpened()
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
    <div className="button-row">
      <a href={mailLink(worker.email)} className="btn">
        <Mail size={16} aria-hidden />
        <span className="cut">{worker.email}</span>
      </a>
      {phone ? (
        <a href={phoneLink(phone)} className="btn">
          <Phone size={16} aria-hidden />
          {phone}
        </a>
      ) : null}
    </div>
  )
}
