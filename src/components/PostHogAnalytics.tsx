'use client'

import type {
  AdminPersonAnalyticsQuery,
  AdminTaskAnalyticsQuery,
} from '@codegen/schema'
import { useCallback } from 'react'

import { LoadError } from '@/components/LoadError'
import { TimeLine } from '@/components/TimeLine'
import { AdminPersonAnalytics, AdminTaskAnalytics } from '@/graphql/operations'
import { apolloClient } from '@/lib/apollo'
import { shortWhen } from '@/lib/dossier'
import { productEventLabel } from '@/lib/posthogEvents'
import { useOpenRow } from '@/lib/useOpenRow'

type Did = AdminTaskAnalyticsQuery['adminTaskAnalytics']

const FRESH = { fetchPolicy: 'no-cache' } as const

/** What one person did. Their address finds what they did before they signed in. */
export function WhatPersonDid({ id, email }: { id: string; email: string }) {
  const load = useCallback(
    async (userId: string) => {
      const { data } = await apolloClient.query<AdminPersonAnalyticsQuery>({
        query: AdminPersonAnalytics,
        variables: { userId, email },
        ...FRESH,
      })
      return answered(data?.adminPersonAnalytics)
    },
    [email],
  )
  return <WhatTheyDid id={id} load={load} />
}

export function WhatWasDone({ taskId }: { taskId: string }) {
  return <WhatTheyDid id={taskId} load={loadTask} />
}

async function loadTask(taskId: string): Promise<Did> {
  const { data } = await apolloClient.query<AdminTaskAnalyticsQuery>({
    query: AdminTaskAnalytics,
    variables: { taskId },
    ...FRESH,
  })
  return answered(data?.adminTaskAnalytics)
}

/** A failure is said as one, also when PostHog is what failed. */
function answered(did: Did | undefined): Did {
  if (!did) throw new Error('The API sent no answer.')
  if (did.error) throw new Error(did.error)
  return did
}

/**
 * What someone did, or what was done on a task: how many times, and when. In a
 * card. A thing that nobody did is not in it.
 */
function WhatTheyDid({
  id,
  load,
}: {
  id: string
  load: (id: string) => Promise<Did>
}) {
  const { row: did, loading, error, retry } = useOpenRow({ id, load })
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
