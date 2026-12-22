'use client'

import { Minus, TrendingDown, TrendingUp } from 'lucide-react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import type {
  ComparisonBar,
  KpiCardModel,
  StatusBar,
  TrendPoint,
} from '@/lib/dashboardCharts'
import { usePrefersReducedMotion } from '@/lib/usePrefersReducedMotion'

const INK = '#0A1512'
const MUTED = '#3F514B'
const GRID = '#D7E0DC'
const BRAND = '#00DC82'
const PREVIOUS = '#6B7F77'
const TREND = '#0B6B45'

const tooltipStyle = {
  background: '#FFFFFF',
  border: `1px solid ${GRID}`,
  borderRadius: 12,
  color: INK,
  fontSize: 13,
}

/** Names and numbers stay in the text colour; the mark beside them has the other. */
const tooltipText = { color: INK }

function legendText(name: string) {
  return <span style={{ color: INK }}>{name}</span>
}

/** The three numbers to look at first. */
export function KpiTiles({ kpis }: { kpis: KpiCardModel[] }) {
  const animate = !usePrefersReducedMotion()
  return (
    <div className="kpi-grid">
      {kpis.map((kpi) => (
        <KpiCard key={kpi.key} kpi={kpi} animate={animate} />
      ))}
    </div>
  )
}

export function VisitorsChart({ points }: { points: TrendPoint[] }) {
  const animate = !usePrefersReducedMotion()
  if (points.length === 0) return null
  return (
    <article className="section chart-card">
      <h3>People on the website each day</h3>
      <div
        className="chart-frame"
        role="img"
        aria-label="Line chart of people on the website each day"
      >
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={points}
            margin={{ top: 12, right: 12, left: 0, bottom: 0 }}
          >
            <CartesianGrid stroke={GRID} strokeDasharray="4 4" />
            <XAxis dataKey="name" tick={{ fill: MUTED, fontSize: 12 }} />
            <YAxis
              allowDecimals={false}
              tick={{ fill: MUTED, fontSize: 12 }}
              width={36}
            />
            <Tooltip contentStyle={tooltipStyle} itemStyle={tooltipText} />
            <Line
              type="monotone"
              dataKey="users"
              name="People"
              stroke={TREND}
              strokeWidth={2}
              dot={{ r: 3, fill: BRAND, stroke: TREND }}
              isAnimationActive={animate}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <ChartTable
        caption="People on the website each day"
        headers={['Day', 'People']}
        rows={points.map((row) => [row.name, String(row.users)])}
      />
    </article>
  )
}

export function ComparisonChart({ bars }: { bars: ComparisonBar[] }) {
  const animate = !usePrefersReducedMotion()
  if (bars.length === 0) return null
  return (
    <article className="section chart-card">
      <h3>This period and the one before</h3>
      <div
        className="chart-frame"
        role="img"
        aria-label="Bar chart of new users, tasks posted and new workers, this period and the one before"
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={bars}
            margin={{ top: 24, right: 8, left: 0, bottom: 0 }}
          >
            <CartesianGrid stroke={GRID} strokeDasharray="4 4" />
            <XAxis dataKey="name" tick={{ fill: MUTED, fontSize: 12 }} />
            <YAxis
              allowDecimals={false}
              tick={{ fill: MUTED, fontSize: 12 }}
              width={36}
            />
            <Tooltip contentStyle={tooltipStyle} itemStyle={tooltipText} />
            <Legend formatter={legendText} />
            <Bar
              dataKey="previous"
              name="Before"
              fill={PREVIOUS}
              radius={[8, 8, 0, 0]}
              isAnimationActive={animate}
            >
              <LabelList
                dataKey="previous"
                position="top"
                fill={INK}
                fontSize={12}
              />
            </Bar>
            <Bar
              dataKey="current"
              name="This period"
              fill={BRAND}
              radius={[8, 8, 0, 0]}
              isAnimationActive={animate}
            >
              <LabelList
                dataKey="current"
                position="top"
                fill={INK}
                fontSize={12}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <ChartTable
        caption="This period and the one before"
        headers={['What', 'This period', 'Before']}
        rows={bars.map((row) => [
          row.name,
          String(row.current),
          String(row.previous),
        ])}
      />
    </article>
  )
}

export function StatusChart({ bars }: { bars: StatusBar[] }) {
  const animate = !usePrefersReducedMotion()
  if (bars.length === 0) return null
  return (
    <article className="section chart-card">
      <h3>All tasks by status</h3>
      <div
        className="chart-frame chart-frame-status"
        role="img"
        aria-label="Bar chart of all tasks by status"
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            layout="vertical"
            data={bars}
            margin={{ top: 8, right: 36, left: 8, bottom: 0 }}
          >
            <CartesianGrid stroke={GRID} strokeDasharray="4 4" />
            <XAxis
              type="number"
              allowDecimals={false}
              tick={{ fill: MUTED, fontSize: 12 }}
            />
            <YAxis
              type="category"
              dataKey="name"
              width={80}
              tick={{ fill: INK, fontSize: 12 }}
            />
            <Tooltip contentStyle={tooltipStyle} itemStyle={tooltipText} />
            <Bar
              dataKey="count"
              name="Tasks"
              fill={BRAND}
              radius={[0, 8, 8, 0]}
              isAnimationActive={animate}
            >
              <LabelList
                dataKey="count"
                position="right"
                fill={INK}
                fontSize={12}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <ChartTable
        caption="All tasks by status"
        headers={['Status', 'Tasks']}
        rows={bars.map((row) => [row.name, String(row.count)])}
      />
    </article>
  )
}

function KpiCard({ kpi, animate }: { kpi: KpiCardModel; animate: boolean }) {
  const Icon =
    kpi.direction === 'up'
      ? TrendingUp
      : kpi.direction === 'down'
        ? TrendingDown
        : Minus
  const tone =
    kpi.direction === 'up'
      ? 'delta is-up'
      : kpi.direction === 'down'
        ? 'delta is-down'
        : 'delta'
  const spark = kpi.sparkline.map((value, index) => ({ i: index, v: value }))

  return (
    <article className="metric metric-kpi">
      <p className="metric-label">{kpi.label}</p>
      <p className="metric-value">{kpi.current}</p>
      <p className={tone}>
        <Icon size={16} aria-hidden />
        <span>{kpi.change}</span>
      </p>
      {spark.length > 1 ? (
        <div className="sparkline" aria-hidden>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={spark} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
              <Area
                type="monotone"
                dataKey="v"
                stroke={TREND}
                fill={BRAND}
                fillOpacity={0.22}
                isAnimationActive={animate}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      ) : null}
    </article>
  )
}

function ChartTable({
  caption,
  headers,
  rows,
}: {
  caption: string
  headers: string[]
  rows: string[][]
}) {
  return (
    <details className="chart-details">
      <summary>Show the numbers</summary>
      <table className="chart-table is-numbers">
        <caption className="visually-hidden">{caption}</caption>
        <thead>
          <tr>
            {headers.map((header) => (
              <th key={header} scope="col">
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.join('-')}>
              {row.map((cell, index) => (
                <td key={`${cell}-${index}`}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  )
}
