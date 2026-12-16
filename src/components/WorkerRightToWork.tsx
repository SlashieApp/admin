'use client'

import { useState } from 'react'

import { ConfirmAction } from '@/components/ConfirmAction'
import { CopyButton } from '@/components/CopyButton'
import { AdminRecordRightToWorkCheck } from '@/graphql/operations'
import { apolloClient } from '@/lib/apollo'
import { graphqlErrorMessage } from '@/lib/graphqlErrors'
import {
  codeToCheck,
  formatBirthDate,
  formatDay,
  formatShareCode,
  passedDates,
  RIGHT_TO_WORK_STATES,
  rightToWorkErrorMessage,
  rightToWorkState,
} from '@/lib/rightToWork'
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
 * A worker's right to work (BE-158 / FE-646). The worker sends a Home Office
 * share code; an admin checks it on gov.uk with the date of birth and records
 * Passed or Failed here. `onChanged` reloads the user.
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
  const [endDate, setEndDate] = useState('')
  const [recheckDate, setRecheckDate] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<string | null>(null)

  const verification = worker.verification
  const check = verification?.rightToWork
  const state = rightToWorkState(check)
  const view = RIGHT_TO_WORK_STATES[state]
  const code = codeToCheck(check)
  const dates = passedDates(endDate, recheckDate)

  async function record(passed: boolean) {
    if (passed && 'error' in dates) {
      setError(dates.error)
      return
    }
    setBusy(true)
    setError(null)
    setDone(null)
    try {
      await apolloClient.mutate<AdminRecordRightToWorkCheckMutation>({
        mutation: AdminRecordRightToWorkCheck,
        variables: {
          userId,
          passed,
          expiresAt: passed && !('error' in dates) ? dates.expiresAt : null,
          recheckAt: passed && !('error' in dates) ? dates.recheckAt : null,
        },
      })
      setDone(passed ? 'Recorded as passed.' : 'Recorded as failed.')
      setEndDate('')
      setRecheckDate('')
      onChanged()
    } catch (err) {
      setError(rightToWorkErrorMessage(graphqlErrorMessage(err)))
    } finally {
      setBusy(false)
    }
  }

  const passText =
    'error' in dates
      ? dates.error
      : dates.expiresAt
        ? `Record this share code as passed, with the right to work ending on ${formatDay(dates.expiresAt)}? The worker is asked for a new code before then.`
        : 'Record this share code as passed, with no end date? Only do this if gov.uk shows no time limit.'

  return (
    <div className="stack">
      <h3>Right to work</h3>
      <p>
        <span className={PILL[view.tone]}>{view.label}</span>
      </p>
      <p className="meta">{view.note}</p>
      <dl className="kv">
        <div>
          <dt>Share code</dt>
          <dd className="mono">
            {code ? (
              <>
                {formatShareCode(code)} <CopyButton value={code} />
              </>
            ) : (
              '—'
            )}
          </dd>
        </div>
        <div>
          <dt>Date of birth</dt>
          <dd>{formatBirthDate(dateOfBirth)}</dd>
        </div>
        <div>
          <dt>Sent</dt>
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
          <dd>{verification?.identity.status ?? '—'}</dd>
        </div>
      </dl>
      {error ? <p className="banner banner-error">{error}</p> : null}
      {done ? <p className="banner banner-ok">{done}</p> : null}

      {view.canRecord ? (
        <>
          <p className="meta">
            <a href={GOV_UK_CHECK} target="_blank" rel="noreferrer">
              Check the code on gov.uk
            </a>
            . You need the share code and the date of birth above.
          </p>
          <label className="field">
            Right ends (leave empty if gov.uk shows no time limit)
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
            Ask for a new code from (optional; 30 days before the end if empty)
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
          <ConfirmAction
            label="Passed"
            busyLabel="Saving…"
            confirmText={passText}
            busy={busy}
            onConfirm={() => void record(true)}
          />
          <ConfirmAction
            danger
            label="Failed"
            busyLabel="Saving…"
            confirmText="Record this share code as failed? The worker is told to send a new one."
            busy={busy}
            onConfirm={() => void record(false)}
          />
        </>
      ) : null}
    </div>
  )
}
