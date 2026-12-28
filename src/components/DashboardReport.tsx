import { ChevronRight, Minus, TrendingDown, TrendingUp } from 'lucide-react'
import Link from 'next/link'
import type { ReactNode } from 'react'

import { VisitsChart } from '@/components/DashboardCharts'
import { RetryLoad } from '@/components/DashboardControls'
import { countsNow, dayName, periodNumbers } from '@/lib/dashboardCharts'
import { comparedWith, periodLabel, type AdminOpsRange } from '@/lib/opsRange'
import { DASHBOARD_PRODUCT_EVENTS } from '@/lib/posthogEvents'
import { londonToday } from '@/lib/workingDays'
import { loadOps, loadWebsite } from '@/server/home'

type Ops = Parameters<typeof periodNumbers>[0]
type Period = { range: AdminOpsRange }

const TRENDS = { up: TrendingUp, down: TrendingDown, same: Minus }

/** What happened in the period, and how that moved since the one before. */
export async function PeriodNumbers({ range }: Period) {
  const { data, error } = await loadOps(range)
  if (error !== null) {
    return <RetryLoad>These numbers could not be loaded. {error}</RetryLoad>
  }
  return <NumberGrid ops={data} />
}

export function PeriodNumbersWait() {
  return (
    <Loading>
      <NumberGrid ops={null} />
    </Loading>
  )
}

function NumberGrid({ ops }: { ops: Ops }) {
  return (
    <dl className="home-period">
      {periodNumbers(ops).map(({ label, value, change, way, tone }) => {
        const Trend = TRENDS[way]
        return (
          <div key={label}>
            <dt>{label}</dt>
            {value === null ? (
              <>
                <dd className="home-value">
                  <Bone />
                </dd>
                <dd className="home-change">
                  <Bone />
                </dd>
              </>
            ) : (
              <>
                <dd className="home-value">
                  {value.toLocaleString('en-GB')}
                  <Trend
                    size={16}
                    className={tone ? `is-${tone}` : undefined}
                    aria-hidden
                  />
                </dd>
                <dd className="home-change">{change}</dd>
              </>
            )}
          </div>
        )
      })}
    </dl>
  )
}

/** How much there is of it now, whatever the period. */
export async function CountsNow({ range }: Period) {
  const { data, error } = await loadOps(range)
  if (error !== null) return <NotLoaded />
  return <CountGrid ops={data} />
}

export function CountsNowWait() {
  return (
    <Loading>
      <CountGrid ops={null} />
    </Loading>
  )
}

function CountGrid({ ops }: { ops: Ops }) {
  return (
    <ul className="home-now">
      {countsNow(ops).map(({ label, count, href }) => {
        const inside = (
          <>
            <span>
              {label}
              {href ? <ChevronRight size={14} aria-hidden /> : null}
            </span>
            <strong>
              {count === null ? <Bone /> : count.toLocaleString('en-GB')}
            </strong>
          </>
        )
        return (
          <li key={label}>
            {href ? (
              <Link href={href} prefetch={false}>
                {inside}
              </Link>
            ) : (
              <div>{inside}</div>
            )}
          </li>
        )
      })}
    </ul>
  )
}

/** Which line is which. Left out when there are no lines. */
export async function VisitsLegend({ range }: Period) {
  const { data } = await loadWebsite(range)
  return data?.configured ? <VisitsLegendWait range={range} /> : null
}

export function VisitsLegendWait({ range }: Period) {
  return (
    <span className="home-legend">
      <span>{periodLabel(range)}</span>
      <span>{upperFirst(comparedWith(range))}</span>
    </span>
  )
}

export async function Visits({ range }: Period) {
  const { data, error } = await loadWebsite(range)
  if (error !== null) {
    return <RetryLoad>The website numbers could not be loaded. {error}</RetryLoad>
  }
  if (!data.configured) {
    return (
      <p className="card-none">
        These numbers are not set up here yet. A developer needs to add{' '}
        <code>POSTHOG_PERSONAL_API_KEY</code> and{' '}
        <code>POSTHOG_PROJECT_ID</code> to the API.
      </p>
    )
  }
  return (
    <div className="home-visits">
      <p className="card-say">{ONLY_WHO_ACCEPTS}</p>
      <VisitsChart days={data.visitors} today={londonToday()} />
      <details className="disclosure card-fold">
        <summary>Show the numbers</summary>
        <div
          role="region"
          aria-label="People on the website each day, in numbers"
          tabIndex={0}
        >
          <table className="plain-table">
            <thead>
              <tr>
                <th scope="col">Day</th>
                <th scope="col">{periodLabel(range)}</th>
                <th scope="col">{upperFirst(comparedWith(range))}</th>
              </tr>
            </thead>
            <tbody>
              {data.visitors.map(({ day, users, before }) => (
                <tr key={day}>
                  <td>{dayName(day)}</td>
                  <td>{users.toLocaleString('en-GB')}</td>
                  <td>
                    {before?.users.toLocaleString('en-GB') ?? 'No such day'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  )
}

export function VisitsWait() {
  return (
    <Loading>
      <p className="card-say">{ONLY_WHO_ACCEPTS}</p>
      <p className="visits-read">
        <strong>
          <Bone />
        </strong>
      </p>
      <div className="visits-chart skeleton-card" />
    </Loading>
  )
}

/** Every step in the order it happens, so a 0 is easy to see. */
export async function WhatPeopleDid({ range }: Period) {
  const { data, error } = await loadWebsite(range)
  if (error !== null) return <NotLoaded />
  if (!data.configured) return <p className="card-none">Not set up here yet.</p>
  const totals = new Map(data.totals.map((row) => [row.event, row]))
  return (
    <StepTable
      cells={(event) => {
        const { count = 0, users = 0 } = totals.get(event) ?? {}
        return [count.toLocaleString('en-GB'), users.toLocaleString('en-GB')]
      }}
    />
  )
}

export function WhatPeopleDidWait() {
  return (
    <Loading>
      <StepTable cells={() => [<Bone key="times" />, <Bone key="people" />]} />
    </Loading>
  )
}

function StepTable({
  cells,
}: {
  cells: (event: string) => [times: ReactNode, people: ReactNode]
}) {
  return (
    <div className="home-steps">
      <p className="card-say">
        {ONLY_WHO_ACCEPTS} Most of what people do in the phone app is not counted
        yet.
      </p>
      <table className="plain-table">
        <thead>
          <tr>
            <th scope="col">What</th>
            <th scope="col">Times</th>
            <th scope="col">People</th>
          </tr>
        </thead>
        <tbody>
          {DASHBOARD_PRODUCT_EVENTS.map(({ event, label }) => {
            const [times, people] = cells(event)
            return (
              <tr key={event}>
                <td>{label}</td>
                <td>{times}</td>
                <td>{people}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

const ONLY_WHO_ACCEPTS =
  'Only people who accept analytics are counted, so the real numbers are higher.'

/** A part of the page in its shape, so nothing moves when the numbers come. */
function Loading({ children }: { children: ReactNode }) {
  return (
    <div aria-busy>
      <p className="visually-hidden">Loading…</p>
      {children}
    </div>
  )
}

/** Where a number will be. */
function Bone() {
  return <span className="bone" aria-hidden />
}

/** Another card says why, and has the button. */
function NotLoaded() {
  return <p className="card-none">Not loaded</p>
}

function upperFirst(words: string): string {
  return words.charAt(0).toUpperCase() + words.slice(1)
}
