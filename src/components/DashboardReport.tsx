import { ChevronRight } from 'lucide-react'
import Link from 'next/link'

import {
  ComparisonChart,
  KpiTiles,
  StatusChart,
  VisitorsChart,
} from '@/components/DashboardCharts'
import { LoadError } from '@/components/DashboardControls'
import {
  toComparisonBars,
  toCoreKpis,
  toDauSeries,
  toStatusBars,
  type OpsCount,
} from '@/lib/dashboardCharts'
import { changeWords } from '@/lib/opsRange'
import { DASHBOARD_PRODUCT_EVENTS } from '@/lib/posthogEvents'
import { userListPath } from '@/lib/userList'
import type { ProductDashboardMetrics } from '@/server/posthog'
import type { AdminOpsSummaryQuery } from '@codegen/schema'

/** Counted from Slashie's own records, so these are exact. */
export function SlashieNumbers({
  ops,
}: {
  ops: AdminOpsSummaryQuery['adminOpsSummary']
}) {
  const kpis = toCoreKpis(ops)
  return (
    <>
      <KpiTiles kpis={kpis} />
      <ComparisonChart bars={toComparisonBars(kpis)} />

      <h3>Quotes, bookings and reports</h3>
      <div className="metrics">
        <CountTile label="Quotes sent" count={ops.quotesSent} />
        <CountTile label="Quotes accepted" count={ops.quotesAccepted} />
        <CountTile label="Bookings made" count={ops.ordersOpened} />
        <CountTile label="Jobs completed" count={ops.jobsCompleted} />
        <CountTile label="Reports sent" count={ops.reportsSubmitted} />
      </div>

      <h3>Right now</h3>
      <div className="metrics">
        <article className="metric">
          <p className="metric-label">Tasks suspended by Slashie</p>
          <p className="metric-value">{ops.hiddenTasks}</p>
        </article>
        <Link
          href={userListPath({ disabled: 'yes' })}
          className="metric is-link"
        >
          <p className="metric-label">
            Disabled users
            <ChevronRight size={16} aria-hidden />
          </p>
          <p className="metric-value">{ops.disabledUsers}</p>
        </Link>
      </div>
      <StatusChart bars={toStatusBars(ops.tasksByStatus)} />
    </>
  )
}

function CountTile({
  label,
  count,
}: {
  label: string
  count?: OpsCount | null
}) {
  if (!count) return null
  return (
    <article className="metric">
      <p className="metric-label">{label}</p>
      <p className="metric-value">{count.current}</p>
      <p className="meta">{changeWords(count)}</p>
    </article>
  )
}

/** From the website's analytics, which only see people who said yes to them. */
export function WebsiteNumbers({
  product,
}: {
  product: ProductDashboardMetrics
}) {
  return (
    <>
      <h3>On the website</h3>
      <p className="muted">
        Only people who accept analytics are counted, so the real numbers are
        higher. Most of what people do in the phone app is not counted yet.
      </p>
      <WebsiteBody product={product} />
    </>
  )
}

function WebsiteBody({ product }: { product: ProductDashboardMetrics }) {
  if (!product.configured) {
    return (
      <p className="banner banner-warn">
        These numbers are not set up here yet. A developer needs to add{' '}
        <code>POSTHOG_PERSONAL_API_KEY</code> and{' '}
        <code>POSTHOG_PROJECT_ID</code> to this site.
      </p>
    )
  }
  if (product.error) {
    return (
      <LoadError what="The website numbers" reason={product.error} />
    )
  }
  const totals = new Map(product.totals.map((row) => [row.event, row]))
  return (
    <>
      <VisitorsChart points={toDauSeries(product.dau)} />
      <article className="section">
        <h3>What people did</h3>
        <div className="chart-table-wrap">
          <table className="chart-table is-numbers">
            <thead>
              <tr>
                <th scope="col">What</th>
                <th scope="col">Times</th>
                <th scope="col">People</th>
              </tr>
            </thead>
            <tbody>
              {/* Every step in the order it happens, so a 0 is easy to see. */}
              {DASHBOARD_PRODUCT_EVENTS.map(({ event, label }) => (
                <tr key={event}>
                  <th scope="row">{label}</th>
                  <td>{totals.get(event)?.count ?? 0}</td>
                  <td>{totals.get(event)?.users ?? 0}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </article>
    </>
  )
}
