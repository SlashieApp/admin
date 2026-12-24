'use client'

import { ShieldCheck } from 'lucide-react'
import { useRef, useState } from 'react'

import { Card, Lines } from '@/components/Card'
import { CheckSteps } from '@/components/CheckSteps'
import { CopyButton } from '@/components/CopyButton'
import {
  CheckDateFields,
  NO_DATES,
  RecordButtons,
  useRecordCheck,
} from '@/components/RecordCheck'
import { StateWord } from '@/components/StateWord'
import { displayName, inWords } from '@/lib/dossier'
import type { Person, PersonWorker } from '@/lib/personData'
import {
  codeToCheck,
  formatBirthDate,
  formatDay,
  formatShareCode,
  recordedMessage,
  RIGHT_TO_WORK_RECORDS,
  rightToWorkInList,
  rightToWorkPanel,
  waitingSince,
} from '@/lib/rightToWork'

/**
 * A worker's right to work (BE-158, FE-646, BE-174). The worker sends a Home
 * Office share code, or asks for a manual check of their British or Irish
 * passport; an admin does the check and records Passed or Failed. What each
 * state and each kind of check says is in `lib/rightToWork.ts`.
 */
type Props = {
  person: Person
  /** A result is on file. `text` says which. */
  onRecorded: (text: string) => void
}

/** The check that waits for an admin, before anything else on the page. */
export function WaitingCheck({ person, onRecorded }: Props) {
  const foot = useRef<HTMLDivElement>(null)
  const check = person.worker?.verification?.rightToWork
  const { check: kind, record, standing, note } = rightToWorkPanel(check)
  // A provider sends its own result, so there is nothing to record then.
  if (!kind || !record || record.direct) return null
  return (
    <Card
      tone="warn"
      icon={ShieldCheck}
      title={`Right to work: ${kind.short}`}
      beside={waitingSince(check)}
    >
      <CheckSteps
        // Another kind of check is another form.
        key={record.method}
        worker={person}
        method={record.method}
        standing={standing}
        note={note}
        foot={() => foot.current}
        layout={(steps, buttons) => (
          <>
            <div className="card-body">{steps}</div>
            <div ref={foot} className="card-foot">
              {buttons}
            </div>
          </>
        )}
        onRecorded={(passed, text) => onRecorded(text)}
      />
    </Card>
  )
}

/** What is on record. While a check waits, its own card has the rest. */
export function RightToWorkCard({
  person,
  worker,
  onRecorded,
}: Props & { worker: PersonWorker }) {
  const { verification } = worker
  const check = verification?.rightToWork
  const panel = rightToWorkPanel(check)
  const waits = panel.record !== null && !panel.record.direct
  const code = codeToCheck(check)
  const tax = verification?.taxDetails
  return (
    <Card
      title="Right to work"
      beside={
        <StateWord
          // Ended stays ended, also while a new check waits.
          tone={panel.state === 'expired' ? 'bad' : rightToWorkInList(check).tone}
        >
          {panel.label}
        </StateWord>
      }
    >
      {waits ? null : <p className="card-say">{panel.note}</p>}
      <Lines
        facts={[
          panel.check && !waits ? ['Kind of check', panel.check.label] : null,
          code && !waits
            ? [
                'Share code',
                <span key="code" className="lines-copy">
                  <span className="mono">{formatShareCode(code)}</span>
                  <CopyButton
                    value={code}
                    what="the share code"
                    className="link-button"
                  />
                </span>,
              ]
            : null,
          waits
            ? null
            : ['Date of birth', formatBirthDate(person.profile.dateOfBirth)],
          // For a renewal the API has the date of the first one only (BE-186).
          check?.submittedAt && !check.pendingMethod
            ? [panel.check?.sentLabel ?? 'Sent', formatDay(check.submittedAt)]
            : null,
          check?.checkedAt ? ['Checked', formatDay(check.checkedAt)] : null,
          check?.checkedAt || check?.expiresAt
            ? [
                'Right ends',
                check.expiresAt
                  ? formatDay(check.expiresAt)
                  : check.status === 'VERIFIED'
                    ? 'No time limit'
                    : 'None on file',
              ]
            : null,
          check?.recheckAt ? ['Recheck from', formatDay(check.recheckAt)] : null,
          [
            'Tax details',
            tax?.complete
              ? `On file (${tax.kind === 'UTR' ? 'UTR' : 'NI number'})`
              : 'Not given',
          ],
          ['ID check', inWords(verification?.identity.status) || 'Not known'],
          ['Verified tick', worker.isVerified ? 'Yes' : 'No'],
        ]}
      />
      {panel.record?.direct ? (
        // Closed again once a result is on file.
        <details
          key={String(check?.checkedAt ?? '')}
          className="disclosure card-fold"
        >
          <summary>Record a passport check you have done</summary>
          <RecordPassport
            person={person}
            standing={panel.standing}
            taxDetailsComplete={tax?.complete ?? false}
            onRecorded={onRecorded}
          />
        </details>
      ) : null}
    </Card>
  )
}

/** Nothing waits, and an admin has seen a passport all the same. */
function RecordPassport({
  person,
  standing,
  taxDetailsComplete,
  onRecorded,
}: Props & { standing: boolean; taxDetailsComplete: boolean }) {
  const [dates, setDates] = useState(NO_DATES)
  const name = displayName(person)
  const recording = useRecordCheck({
    userId: person.id,
    method: 'MANUAL_PASSPORT',
    standing,
    dates,
    onDates: setDates,
    onRecorded: (passed) =>
      onRecorded(`${name}: ${recordedMessage({ passed, taxDetailsComplete })}`),
  })
  return (
    <div className="card-fold-in">
      <p className="meta">
        For a British or Irish passport you have seen yourself. The worker does
        not have to ask first.
      </p>
      <p className="rule">
        <ShieldCheck size={16} aria-hidden />
        {RIGHT_TO_WORK_RECORDS.MANUAL_PASSPORT.rule}
      </p>
      <CheckDateFields recording={recording} />
      {recording.error ? (
        <p className="banner banner-error" role="alert">
          {recording.error}
        </p>
      ) : null}
      <div className="button-row">
        <RecordButtons recording={recording} about={name} />
      </div>
    </div>
  )
}
