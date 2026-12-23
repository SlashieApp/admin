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

// The same values as in globals.css: a chart needs them as plain colours.
const INK = '#0A1512'
const MUTED = '#52525B'
const LINE = '#E4E4E7'
/** What is counted now. What it is measured against is grey. */
const NOW = '#02A567'
const BEFORE = '#A1A1AA'

const tick = { fill: MUTED, fontSize: 12 }
const baseline = { stroke: LINE }

const tooltipStyle = {
  background: '#FFFFFF',
  border: 0,
  borderRadius: 12,
  boxShadow: 'var(--floating)',
  color: INK,
  fontSize: 13,
}

/** Behind the bar the pointer is on. */
const tooltipBand = { fill: INK, fillOpacity: 0.04 }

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
    <article className="section">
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
            <CartesianGrid stroke={LINE} vertical={false} />
            <XAxis
              dataKey="name"
              tick={tick}
              tickLine={false}
              axisLine={baseline}
            />
            <YAxis
              allowDecimals={false}
              tick={tick}
              tickLine={false}
              axisLine={false}
              width={36}
            />
            <Tooltip
              contentStyle={tooltipStyle}
              itemStyle={tooltipText}
              cursor={{ stroke: BEFORE }}
            />
            <Line
              type="monotone"
              dataKey="users"
              name="People"
              stroke={NOW}
              strokeWidth={2}
              dot={{ r: 3, fill: NOW, stroke: '#FFFFFF', strokeWidth: 1 }}
              activeDot={{ r: 5, fill: NOW, stroke: '#FFFFFF', strokeWidth: 2 }}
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
    <article className="section">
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
            barGap={2}
          >
            <CartesianGrid stroke={LINE} vertical={false} />
            <XAxis
              dataKey="name"
              tick={tick}
              tickLine={false}
              axisLine={baseline}
            />
            <YAxis
              allowDecimals={false}
              tick={tick}
              tickLine={false}
              axisLine={false}
              width={36}
            />
            <Tooltip
              contentStyle={tooltipStyle}
              itemStyle={tooltipText}
              cursor={tooltipBand}
            />
            <Legend
              formatter={legendText}
              iconSize={10}
              wrapperStyle={{ fontSize: 13 }}
            />
            <Bar
              dataKey="previous"
              name="Before"
              fill={BEFORE}
              radius={[4, 4, 0, 0]}
              maxBarSize={32}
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
              fill={NOW}
              radius={[4, 4, 0, 0]}
              maxBarSize={32}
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
    <article className="section">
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
            <CartesianGrid stroke={LINE} horizontal={false} />
            <XAxis
              type="number"
              allowDecimals={false}
              tick={tick}
              tickLine={false}
              axisLine={false}
            />
            <YAxis
              type="category"
              dataKey="name"
              width={80}
              tick={{ fill: INK, fontSize: 12 }}
              tickLine={false}
              axisLine={baseline}
            />
            <Tooltip
              contentStyle={tooltipStyle}
              itemStyle={tooltipText}
              cursor={tooltipBand}
            />
            <Bar
              dataKey="count"
              name="Tasks"
              fill={NOW}
              radius={[0, 4, 4, 0]}
              maxBarSize={24}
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
    <article className="metric">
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
                stroke={NOW}
                strokeWidth={2}
                fill={NOW}
                fillOpacity={0.1}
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
