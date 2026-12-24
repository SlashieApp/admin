'use client'

import { TriangleAlert } from 'lucide-react'
import { useState } from 'react'

import { Card, Lines } from '@/components/Card'
import { Question } from '@/components/ConfirmAction'
import { TextField } from '@/components/FormField'
import { SideSheet } from '@/components/SideSheet'
import { graphqlErrorMessage } from '@/lib/graphqlErrors'
import { givePro, type PersonWorker } from '@/lib/personData'
import {
  type AdminUnlimitedView,
  describeUnlimited,
  hasPaidPlan,
  planLine,
  UNLIMITED_LENGTHS,
  type UnlimitedLength,
  unlimitedIsActive,
  unlimitedUntil,
} from '@/lib/unlimited'
import { useSheetValues } from '@/lib/useFormValues'

/** "Give Slashie Pro", or "Replace" while some was given that still runs. */
export function proAction(worker: PersonWorker): string {
  return unlimitedIsActive(worker.adminPro as AdminUnlimitedView)
    ? 'Replace Slashie Pro'
    : 'Give Slashie Pro'
}

/** The worker's plan, and Slashie Pro given in admin (BE-117). */
export function ProCard({
  worker,
  ending,
  onGive,
  onEnd,
}: {
  worker: PersonWorker
  /** It is being ended. */
  ending: boolean
  onGive: () => void
  onEnd: () => void
}) {
  const given = worker.adminPro as AdminUnlimitedView
  const { membership } = worker
  return (
    <Card title="Slashie Pro">
      {hasPaidPlan(membership, given) ? (
        <p className="rule is-warn">
          <TriangleAlert size={16} aria-hidden />
          {"This worker has a paid plan. Giving Slashie Pro doesn't stop their billing."}
        </p>
      ) : null}
      <Lines
        facts={[
          ['Plan', planLine(membership, given)],
          [
            'Quotes this month',
            membership.hasPro
              ? `${membership.quotesUsedThisMonth} (no limit)`
              : `${membership.quotesUsedThisMonth} of ${membership.freeQuotesPerMonth}`,
          ],
        ]}
      />
      {given ? <p className="card-say">{describeUnlimited(given)}</p> : null}
      <div className="card-actions">
        <button
          type="button"
          className="btn"
          aria-haspopup="dialog"
          onClick={onGive}
        >
          {proAction(worker)}
        </button>
        {unlimitedIsActive(given) ? (
          <button
            type="button"
            className="btn btn-danger"
            aria-haspopup="dialog"
            aria-disabled={ending}
            onClick={() => {
              if (!ending) onEnd()
            }}
          >
            {ending ? 'Ending…' : 'End Slashie Pro now'}
          </button>
        ) : null}
      </div>
    </Card>
  )
}

const START: { length: UnlimitedLength; date: string } = {
  length: '1m',
  date: '',
}

/**
 * Gives a worker Slashie Pro: until a date or with no end, as if they had paid
 * with no auto-renew. Stripe is never touched, so a worker who already pays
 * keeps paying.
 */
export function ProSheet({
  open,
  userId,
  name,
  worker,
  onClose,
  onGiven,
}: {
  open: boolean
  userId: string
  name: string
  worker: PersonWorker
  onClose: () => void
  onGiven: () => void
}) {
  const { values, change, isDirty, problem, fail } = useSheetValues(open, START)
  const [asks, setAsks] = useState(false)
  const [busy, setBusy] = useState(false)
  const { length, date } = values
  const chosen = unlimitedUntil(length, date)
  const action = proAction(worker)

  async function give() {
    if ('error' in chosen) return
    setBusy(true)
    try {
      await givePro(userId, chosen.until)
      onGiven()
    } catch (err) {
      fail(graphqlErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const until =
    'error' in chosen
      ? ''
      : chosen.until
        ? `until ${chosen.until.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}`
        : 'with no end'

  return (
    <>
      <SideSheet
        open={open}
        title={action}
        isDirty={isDirty}
        busy={busy}
        action={action}
        problem={problem}
        onSubmit={() => {
          if ('error' in chosen) fail(chosen.error, 'date')
          else setAsks(true)
        }}
        onClose={onClose}
      >
        <p className="muted">
          For {name}. It reads like a paid plan with no auto-renew, and nothing
          changes in Stripe.
        </p>
        <fieldset className="fieldset">
          <legend>How long</legend>
          {UNLIMITED_LENGTHS.map((option) => (
            <label key={option.value} className="check">
              <input
                type="radio"
                name="length"
                value={option.value}
                checked={length === option.value}
                onChange={() => change({ length: option.value })}
              />
              {option.label}
            </label>
          ))}
        </fieldset>
        {length === 'date' ? (
          <TextField
            type="date"
            name="date"
            label="End date"
            value={date}
            error={problem?.field === 'date' ? problem.text : null}
            onChange={(next) => change({ date: next })}
          />
        ) : null}
      </SideSheet>
      <Question
        open={asks}
        about={name}
        text={`Give this worker Slashie Pro ${until}? It reads like a paid plan with no auto-renew. Nothing changes in Stripe.`}
        yes={action}
        onYes={() => void give()}
        onClose={() => setAsks(false)}
      />
    </>
  )
}
