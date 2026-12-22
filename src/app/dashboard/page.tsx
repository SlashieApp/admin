import { Suspense } from 'react'

import { LoadError, RangeTabs } from '@/components/DashboardControls'
import { SlashieNumbers, WebsiteNumbers } from '@/components/DashboardReport'
import { NeedsYou } from '@/components/NeedsYou'
import { AdminOpsSummary, AdminWaiting } from '@/graphql/operations'
import {
  comparedWith,
  parseAdminOpsRange,
  type AdminOpsRange,
} from '@/lib/opsRange'
import { WAITING_SHOWN } from '@/lib/waiting'
import { getServerAuthToken } from '@/server/auth'
import { serverGraphql } from '@/server/graphql'
import { fetchDashboardProductMetrics } from '@/server/posthog'
import type { AdminOpsSummaryQuery, AdminWaitingQuery } from '@codegen/schema'

export const dynamic = 'force-dynamic'

/**
 * What needs a person comes first, then how Slashie is doing. Each part loads
 * on its own, so slow website numbers never hold up an open report.
 */
export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string }>
}) {
  const range = parseAdminOpsRange((await searchParams).range)

  return (
    <div className="stack dashboard">
      <div className="page-intro">
        <h1>Dashboard</h1>
      </div>

      <section className="stack" aria-labelledby="needs-you">
        <h2 id="needs-you" className="section-heading">
          Needs you
        </h2>
        <Suspense fallback={<Loading />}>
          <Waiting />
        </Suspense>
      </section>

      <section className="stack dashboard-doing" aria-labelledby="doing">
        <div className="section-head">
          <h2 id="doing" className="section-heading">
            How Slashie is doing
          </h2>
          <RangeTabs range={range} />
        </div>
        <div className="stack dashboard-numbers">
          <p className="muted">Compared with {comparedWith(range)}.</p>
          <Suspense fallback={<Loading />}>
            <Numbers range={range} />
          </Suspense>
          <Suspense fallback={<Loading />}>
            <Website range={range} />
          </Suspense>
        </div>
      </section>
    </div>
  )
}

async function Waiting() {
  const result = await load<AdminWaitingQuery>(AdminWaiting, {
    first: WAITING_SHOWN,
  })
  if ('error' in result) {
    return <LoadError what="What is waiting for you" reason={result.error} />
  }
  return <NeedsYou waiting={result.data} />
}

async function Numbers({ range }: { range: AdminOpsRange }) {
  const result = await load<AdminOpsSummaryQuery>(AdminOpsSummary, { range })
  if ('error' in result) {
    return <LoadError what="These numbers" reason={result.error} />
  }
  return <SlashieNumbers ops={result.data.adminOpsSummary} />
}

async function Website({ range }: { range: AdminOpsRange }) {
  return <WebsiteNumbers product={await fetchDashboardProductMetrics(range)} />
}

/** Never answers with a 0 it does not know: a failure is said as a failure. */
async function load<T>(
  document: Parameters<typeof serverGraphql>[0],
  variables: Record<string, unknown>,
): Promise<{ data: T } | { error: string }> {
  const token = await getServerAuthToken()
  if (!token) return { error: 'Sign in again to see it.' }
  try {
    return { data: await serverGraphql<T>(document, variables, token) }
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'Unknown error' }
  }
}
function Loading() {
  return (
    <div aria-busy="true">
      <p className="visually-hidden">Loading…</p>
      <div className="skeleton-card" aria-hidden />
    </div>
  )
}
