import { changeWords } from '@/lib/opsRange'
import { taskStatusLabel } from '@/lib/taskList'

export type OpsCount = {
  current: number
  previous?: number | null
  percentChange?: number | null
}

export type CoreOpsCounts = {
  newUsers: OpsCount
  tasksCreated: OpsCount
  workersRegistered: OpsCount
}

export type StatusCount = {
  status: string
  count: number
}

export type DayUsers = {
  day: string
  users: number
}

export type ChangeDirection = 'up' | 'down' | 'flat'

export type KpiCardModel = {
  key: 'newUsers' | 'tasksCreated' | 'workersRegistered'
  label: string
  current: number
  previous: number | null
  percentChange: number | null
  /** "Up 50%, was 8". Empty when there is nothing to compare with. */
  change: string
  direction: ChangeDirection
  sparkline: number[]
}

export type ComparisonBar = {
  name: string
  current: number
  previous: number
}

export type StatusBar = {
  name: string
  count: number
}

export type TrendPoint = {
  name: string
  users: number
}

export function changeDirection(value?: number | null): ChangeDirection {
  if (value == null || Number.isNaN(Number(value)) || Number(value) === 0) {
    return 'flat'
  }
  return Number(value) > 0 ? 'up' : 'down'
}

/** Honest two-point sparkline from period totals — never invents extra days. */
export function sparklineFromCount(count: OpsCount): number[] {
  if (count.previous == null) return [count.current]
  return [count.previous, count.current]
}

const CORE_KPI_META: Array<{
  key: KpiCardModel['key']
  label: string
}> = [
  { key: 'newUsers', label: 'New users' },
  { key: 'tasksCreated', label: 'Tasks posted' },
  { key: 'workersRegistered', label: 'New workers' },
]

export function toCoreKpis(ops: CoreOpsCounts | null | undefined): KpiCardModel[] {
  if (!ops) return []
  return CORE_KPI_META.map(({ key, label }) => {
    const count = ops[key]
    const percentChange = count.percentChange ?? null
    return {
      key,
      label,
      current: count.current,
      previous: count.previous ?? null,
      percentChange,
      change: changeWords(count),
      direction: changeDirection(percentChange),
      sparkline: sparklineFromCount(count),
    }
  })
}

export function toComparisonBars(kpis: KpiCardModel[]): ComparisonBar[] {
  return kpis.map((kpi) => ({
    name: kpi.label,
    current: kpi.current,
    previous: kpi.previous ?? 0,
  }))
}

export function toStatusBars(
  rows?: StatusCount[] | null,
): StatusBar[] {
  if (!rows?.length) return []
  return rows.map((row) => ({
    name: taskStatusLabel(row.status),
    count: row.count,
  }))
}

const DAY = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
})

/** "2026-09-07" → "7 Sept". Anything else is shown as sent. */
export function shortDay(day: string): string {
  const date = new Date(`${day}T00:00:00.000Z`)
  return Number.isNaN(date.getTime()) ? day : DAY.format(date)
}

export function toDauSeries(rows?: DayUsers[] | null): TrendPoint[] {
  if (!rows?.length) return []
  return rows.map((row) => ({
    name: shortDay(row.day),
    users: row.users,
  }))
}

export function hasRenderableSeries(
  kpis: KpiCardModel[],
  status: StatusBar[],
  dau: TrendPoint[],
): boolean {
  return kpis.length > 0 || status.length > 0 || dau.length > 0
}
