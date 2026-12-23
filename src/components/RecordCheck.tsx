'use client'

import { useId, useRef, useState, type RefObject } from 'react'

import { ConfirmAction } from '@/components/ConfirmAction'
import { AdminRecordRightToWorkCheck } from '@/graphql/operations'
import { apolloClient } from '@/lib/apollo'
import { graphqlErrorMessage } from '@/lib/graphqlErrors'
import {
  passedDates,
  recordQuestion,
  RIGHT_TO_WORK_RECORDS,
  rightToWorkErrorMessage,
  type DateError,
  type RecordableMethod,
} from '@/lib/rightToWork'
import type { AdminRecordRightToWorkCheckMutation } from '@codegen/schema'

/** What is typed for a Passed result, as the date fields have it. */
export type CheckDates = { endDate: string; recheckDate: string }

export const NO_DATES: CheckDates = { endDate: '', recheckDate: '' }

type Recording = {
  method: RecordableMethod
  dates: CheckDates
  change: (patch: Partial<CheckDates>) => void
  fields: RefObject<HTMLDivElement | null>
  /** A date that is not right, said under its field. */
  wrong: DateError | null
  /** What the API said when it was not saved. */
  error: string | null
  busy: boolean
  canPass: () => boolean
  question: (passed: boolean) => string
  record: (passed: boolean) => void
}

/**
 * Records the result of one kind of right to work check, on the worker's own
 * page and in the Inbox. The dates are kept by whoever shows the form.
 */
export function useRecordCheck({
  userId,
  method,
  standing,
  dates,
  onDates,
  onRecording,
  onRecorded,
}: {
  userId: string
  method: RecordableMethod
  /** From `rightToWorkPanel`. */
  standing: boolean
  dates: CheckDates
  onDates: (dates: CheckDates) => void
  onRecording?: () => void
  onRecorded: (passed: boolean) => void
}): Recording {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [wrong, setWrong] = useState<DateError | null>(null)
  const fields = useRef<HTMLDivElement>(null)
  const result = passedDates(dates.endDate, dates.recheckDate)

  /** Goes to the date that is not right, before anything is asked. */
  function canPass(): boolean {
    const found = 'error' in result ? result : null
    setWrong(found)
    setError(null)
    if (!found) return true
    const field = fields.current?.querySelector<HTMLElement>(
      `[name="${found.field}"]`,
    )
    const fold = field?.closest('details')
    if (fold) fold.open = true
    field?.focus()
    return false
  }

  async function record(passed: boolean) {
    if (passed && 'error' in result) return
    const kept =
      passed && !('error' in result)
        ? result
        : { expiresAt: null, recheckAt: null }
    setBusy(true)
    setError(null)
    onRecording?.()
    try {
      await apolloClient.mutate<AdminRecordRightToWorkCheckMutation>({
        mutation: AdminRecordRightToWorkCheck,
        variables: { userId, passed, method, ...kept },
      })
      onDates(NO_DATES)
      onRecorded(passed)
    } catch (err) {
      setError(rightToWorkErrorMessage(graphqlErrorMessage(err)))
    } finally {
      setBusy(false)
    }
  }

  return {
    method,
    dates,
    change: (patch) => {
      onDates({ ...dates, ...patch })
      setWrong(null)
      setError(null)
    },
    fields,
    wrong,
    error,
    busy,
    canPass,
    question: (passed) =>
      recordQuestion({
        method,
        passed,
        expiresAt: passed && !('error' in result) ? result.expiresAt : null,
        standing,
      }),
    record: (passed) => void record(passed),
  }
}

/** The two dates of a Passed result. Both can stay empty. */
export function CheckDateFields({ recording }: { recording: Recording }) {
  const { method, dates, change, fields, wrong } = recording
  const text = RIGHT_TO_WORK_RECORDS[method]
  // The fold is open from the start when there is something in it.
  const [hadDates] = useState(Boolean(dates.endDate || dates.recheckDate))
  const inputs = (
    <div ref={fields} className="grid-2">
      <DateField
        name="endDate"
        label="Right ends"
        hint={text.endDateHint}
        value={dates.endDate}
        error={wrong?.field === 'endDate' ? wrong.error : null}
        onChange={(endDate) => change({ endDate })}
      />
      <DateField
        name="recheckDate"
        label="Ask for a new check from"
        hint="Optional. 30 days before the end if empty."
        value={dates.recheckDate}
        error={wrong?.field === 'recheckDate' ? wrong.error : null}
        onChange={(recheckDate) => change({ recheckDate })}
      />
    </div>
  )
  if (!text.datesFold) return inputs
  return (
    <details className="disclosure" open={hadDates || undefined}>
      <summary>{text.datesFold}</summary>
      {inputs}
    </details>
  )
}

function DateField({
  name,
  label,
  hint,
  value,
  error,
  onChange,
}: {
  name: string
  label: string
  hint: string
  value: string
  error: string | null
  onChange: (value: string) => void
}) {
  const id = useId()
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        name={name}
        className="input"
        type="date"
        value={value}
        aria-invalid={error ? true : undefined}
        aria-describedby={`${id}-hint${error ? ` ${id}-error` : ''}`}
        onChange={(event) => onChange(event.target.value)}
      />
      <span id={`${id}-hint`} className="field-hint">
        {hint}
      </span>
      {error ? (
        <span id={`${id}-error`} className="field-error" role="alert">
          {error}
        </span>
      ) : null}
    </div>
  )
}

/** Passed and Failed. Both ask first. */
export function RecordButtons({
  recording,
  about,
  primary = false,
}: {
  recording: Recording
  /** Whose check it is, as the heading of the question. */
  about?: string
  primary?: boolean
}) {
  const { busy, canPass, question, record } = recording
  return (
    <>
      <ConfirmAction
        primary={primary}
        label="Passed"
        busyLabel="Saving…"
        confirmLabel="Record as passed"
        about={about}
        confirmText={question(true)}
        busy={busy}
        canAsk={canPass}
        onConfirm={() => record(true)}
      />
      <ConfirmAction
        danger
        label="Failed"
        busyLabel="Saving…"
        confirmLabel="Record as failed"
        about={about}
        confirmText={question(false)}
        busy={busy}
        onConfirm={() => record(false)}
      />
    </>
  )
}
