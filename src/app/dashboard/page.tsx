import type { Metadata } from 'next'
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

export const metadata: Metadata = { title: 'Dashboard' }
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
        <h2 id="needs-you">Needs you</h2>
        <Suspense fallback={<Loading />}>
          <Waiting />
        </Suspense>
      </section>

      <section className="stack dashboard-doing" aria-labelledby="doing">
        <div className="section-head">
          <h2 id="doing">How Slashie is doing</h2>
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
  const result = await load((token) =>
    serverGraphql<AdminWaitingQuery>(
      AdminWaiting,
      { first: WAITING_SHOWN },
      token,
    ),
  )
  if ('error' in result) {
    return <LoadError what="What is waiting for you" reason={result.error} />
  }
  return <NeedsYou waiting={result.data} />
}

async function Numbers({ range }: { range: AdminOpsRange }) {
  const result = await load((token) =>
    serverGraphql<AdminOpsSummaryQuery>(AdminOpsSummary, { range }, token),
  )
  if ('error' in result) {
    return <LoadError what="These numbers" reason={result.error} />
  }
  return <SlashieNumbers ops={result.data.adminOpsSummary} />
}

async function Website({ range }: { range: AdminOpsRange }) {
  const result = await load((token) =>
    fetchDashboardProductMetrics(range, token),
  )
  if ('error' in result) {
    return <LoadError what="The website numbers" reason={result.error} />
  }
  return <WebsiteNumbers product={result.data} />
}

/** Never answers with a 0 it does not know: a failure is said as a failure. */
async function load<T>(
  read: (token: string) => Promise<T>,
): Promise<{ data: T } | { error: string }> {
  const token = await getServerAuthToken()
  if (!token) return { error: 'Sign in again to see it.' }
  try {
    return { data: await read(token) }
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
