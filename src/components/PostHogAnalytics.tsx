'use client'

import { LoadError } from '@/components/LoadError'
import { TimeLine } from '@/components/TimeLine'
import { shortWhen } from '@/lib/dossier'
import { productEventLabel } from '@/lib/posthogEvents'
import { useOpenRow } from '@/lib/useOpenRow'

type Did = {
  configured: boolean
  error?: string
  events: { timestamp: string; event: string; distinctId: string }[]
  counts: { event: string; count: number; users: number }[]
}

export function personDidPath(userId: string, email: string): string {
  return `/api/admin/posthog/person?${new URLSearchParams({ userId, email })}`
}

export function taskDidPath(taskId: string): string {
  return `/api/admin/posthog/task?${new URLSearchParams({ taskId })}`
}

/** A failure is said as one, also when PostHog is what failed. */
async function loadDid(path: string): Promise<Did> {
  const response = await fetch(path, { credentials: 'same-origin' })
  const did = (await response.json()) as Did
  if (!response.ok || did.error) {
    throw new Error(did.error || `HTTP ${response.status}`)
  }
  return did
}

/**
 * What someone did, or what was done on a task: how many times, and when. In a
 * card. A thing that nobody did is not in it.
 */
export function WhatTheyDid({ path }: { path: string }) {
  const { row: did, loading, error, retry } = useOpenRow({
    id: path,
    load: loadDid,
  })
  return (
    <>
      {error ? (
        <LoadError onRetry={retry}>This could not be loaded. {error}</LoadError>
      ) : null}
      {loading ? <p className="card-none">Loading…</p> : null}
      {did && !did.configured ? (
        <p className="card-none">
          These numbers are not set up here yet, so there is nothing to show.
        </p>
      ) : null}
      {did?.configured ? <Counted did={did} /> : null}
      <p className="card-note">
        The last 30 days, on the website and in the app. Only people who accept
        analytics are counted.
      </p>
    </>
  )
}

function Counted({ did: { counts, events } }: { did: Did }) {
  if (!counts.length && !events.length) {
    return <p className="card-none">Nothing in the last 30 days.</p>
  }
  return (
    <>
      {counts.length ? (
        <table className="plain-table">
          <thead>
            <tr>
              <th scope="col">What</th>
              <th scope="col">Times</th>
            </tr>
          </thead>
          <tbody>
            {counts.map((row) => (
              <tr key={row.event}>
                <td>{productEventLabel(row.event)}</td>
                <td>{row.count.toLocaleString('en-GB')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
      {events.length ? (
        <TimeLine
          label="Each time, newest first"
          items={events.map((row, index) => ({
            id: `${row.timestamp}-${row.event}-${index}`,
            title: productEventLabel(row.event),
            note: (
              <>
                {shortWhen(row.timestamp)} ·{' '}
                <span className="mono">{row.distinctId}</span>
              </>
            ),
          }))}
        />
      ) : null}
    </>
  )
}
