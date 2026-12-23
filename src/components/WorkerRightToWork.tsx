'use client'

import { useState } from 'react'

import { ActionResult } from '@/components/ActionResult'
import { ConfirmAction } from '@/components/ConfirmAction'
import { CopyButton } from '@/components/CopyButton'
import { AdminRecordRightToWorkCheck } from '@/graphql/operations'
import { apolloClient } from '@/lib/apollo'
import { inWords } from '@/lib/dossier'
import { graphqlErrorMessage } from '@/lib/graphqlErrors'
import {
  codeToCheck,
  formatBirthDate,
  formatDay,
  formatShareCode,
  passedDates,
  recordedMessage,
  recordQuestion,
  type RecordableMethod,
  RIGHT_TO_WORK_RECORDS,
  rightToWorkErrorMessage,
  rightToWorkPanel,
} from '@/lib/rightToWork'
import { useKeptFocus } from '@/lib/useKeptFocus'
import { useWaiting } from '@/lib/waitingCounts'
import type {
  AdminRecordRightToWorkCheckMutation,
  AdminUserDetailQuery,
} from '@codegen/schema'

type Worker = NonNullable<
  AdminUserDetailQuery['adminUsers']['items'][number]['worker']
>

const GOV_UK_CHECK = 'https://www.gov.uk/view-right-to-work'

const PILL = { plain: 'pill', warn: 'pill pill-warn', ok: 'pill pill-ok' } as const

/**
 * A worker's right to work (BE-158, FE-646, BE-174). The worker sends a Home
 * Office share code, or asks for a manual check of their British or Irish
 * passport; an admin does the check and records Passed or Failed here. A
 * passport check can also be recorded when nothing waits. What each state
 * and each kind of check says is in `lib/rightToWork.ts`. `onChanged`
 * reloads the user.
 */
export function WorkerRightToWork({
  userId,
  worker,
  dateOfBirth,
  onChanged,
}: {
  userId: string
  worker: Worker
  dateOfBirth: unknown
  onChanged: () => void
}) {
  const { refresh: refreshWaiting } = useWaiting()
  const [done, setDone] = useState<string | null>(null)
  // Passed and Failed go away once a result is saved.
  const part = useKeptFocus<HTMLDivElement>()

  const verification = worker.verification
  const check = verification?.rightToWork
  const panel = rightToWorkPanel(check)
  const code = codeToCheck(check)

  const form = panel.record ? (
    <RecordCheck
      // A new kind of check is a new form: never keep half-filled dates.
      key={panel.record.method}
      userId={userId}
      method={panel.record.method}
      standing={panel.standing}
      onRecording={() => setDone(null)}
      onRecorded={(passed) => {
        setDone(
          recordedMessage({
            passed,
            taxDetailsComplete: verification?.taxDetails.complete ?? false,
          }),
        )
        onChanged()
        // One fewer waits, so the menu counts again.
        refreshWaiting()
      }}
    />
  ) : null

  return (
    <div ref={part} className="stack sub-section" tabIndex={-1}>
      <h3>Right to work</h3>
      <p className="pills">
        <span className={PILL[panel.tone]}>{panel.label}</span>
        {panel.check ? <span className="pill">{panel.check.label}</span> : null}
      </p>
      <p className="meta">{panel.note}</p>
      <dl className="kv">
        {code ? (
          <div>
            <dt>Share code</dt>
            <dd className="mono">
              {formatShareCode(code)} <CopyButton value={code} />
            </dd>
          </div>
        ) : null}
        <div>
          <dt>Date of birth</dt>
          <dd>{formatBirthDate(dateOfBirth)}</dd>
        </div>
        <div>
          <dt>{panel.check?.sentLabel ?? 'Sent'}</dt>
          <dd>{formatDay(check?.submittedAt)}</dd>
        </div>
        <div>
          <dt>Checked</dt>
          <dd>{formatDay(check?.checkedAt)}</dd>
        </div>
        <div>
          <dt>Right ends</dt>
          <dd>
            {check?.expiresAt
              ? formatDay(check.expiresAt)
              : check?.status === 'VERIFIED'
                ? 'No time limit'
                : '—'}
          </dd>
        </div>
        <div>
          <dt>Recheck from</dt>
          <dd>{formatDay(check?.recheckAt)}</dd>
        </div>
        <div>
          <dt>Tax details</dt>
          <dd>
            {verification?.taxDetails.complete
              ? `On file (${verification.taxDetails.kind === 'UTR' ? 'UTR' : 'NI number'})`
              : 'Not given'}
          </dd>
        </div>
        <div>
          <dt>ID check</dt>
          <dd>{inWords(verification?.identity.status) || '—'}</dd>
        </div>
      </dl>
      <ActionResult result={done ? { tone: 'ok', text: done } : null} />

      {panel.record?.direct ? (
        // Closed again once a result is on file.
        <details key={String(check?.checkedAt ?? '')} className="disclosure">
          <summary>Record a passport check you have done</summary>
          <div className="stack">
            <p className="meta">
              For a British or Irish passport you have seen yourself. The worker
              does not have to ask first.
            </p>
            {form}
          </div>
        </details>
      ) : (
        form
      )}
    </div>
  )
}

/** Passed or Failed for one kind of check, asked twice. */
function RecordCheck({
  userId,
  method,
  standing,
  onRecording,
  onRecorded,
}: {
  userId: string
  method: RecordableMethod
  standing: boolean
  onRecording: () => void
  onRecorded: (passed: boolean) => void
}) {
  const [endDate, setEndDate] = useState('')
  const [recheckDate, setRecheckDate] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const text = RIGHT_TO_WORK_RECORDS[method]
  const dates = passedDates(endDate, recheckDate)

  async function record(passed: boolean) {
    if (passed && 'error' in dates) {
      setError(dates.error)
      return
    }
    setBusy(true)
    setError(null)
    onRecording()
    try {
      await apolloClient.mutate<AdminRecordRightToWorkCheckMutation>({
        mutation: AdminRecordRightToWorkCheck,
        variables: {
          userId,
          passed,
          method,
          expiresAt: passed && !('error' in dates) ? dates.expiresAt : null,
          recheckAt: passed && !('error' in dates) ? dates.recheckAt : null,
        },
      })
      setEndDate('')
      setRecheckDate('')
      onRecorded(passed)
    } catch (err) {
      setError(rightToWorkErrorMessage(graphqlErrorMessage(err)))
    } finally {
      setBusy(false)
    }
  }

  const dateFields = (
    <div className="grid-2">
      <label className="field">
        {text.endDateLabel}
        <input
          className="input"
          type="date"
          value={endDate}
          onChange={(e) => {
            setEndDate(e.target.value)
            setError(null)
          }}
        />
      </label>
      <label className="field">
        {text.recheckLabel}
        <input
          className="input"
          type="date"
          value={recheckDate}
          onChange={(e) => {
            setRecheckDate(e.target.value)
            setError(null)
          }}
        />
      </label>
    </div>
  )

  return (
    <>
      <p className="meta">
        {method === 'SHARE_CODE' ? (
          <>
            <a
              href={GOV_UK_CHECK}
              className="inline-link"
              target="_blank"
              rel="noreferrer"
            >
              Check the code on gov.uk
            </a>
            .{' '}
          </>
        ) : null}
        {text.rule}
      </p>
      {text.datesFold ? (
        <details className="disclosure">
          <summary>{text.datesFold}</summary>
          {dateFields}
        </details>
      ) : (
        dateFields
      )}
      {error ? (
        <p className="banner banner-error" role="alert">
          {error}
        </p>
      ) : null}
      <div className="confirm-actions">
        <ConfirmAction
          label="Passed"
          busyLabel="Saving…"
          confirmText={
            'error' in dates
              ? dates.error
              : recordQuestion({
                  method,
                  passed: true,
                  expiresAt: dates.expiresAt,
                  standing,
                })
          }
          busy={busy}
          onConfirm={() => void record(true)}
        />
        <ConfirmAction
          danger
          label="Failed"
          busyLabel="Saving…"
          confirmText={recordQuestion({
            method,
            passed: false,
            expiresAt: null,
            standing,
          })}
          busy={busy}
          onConfirm={() => void record(false)}
        />
      </div>
    </>
  )
}
