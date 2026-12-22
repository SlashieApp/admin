export type AdminOpsRange =
  | 'LAST_7_DAYS'
  | 'LAST_30_DAYS'
  | 'THIS_MONTH'
  | 'LAST_MONTH'

export const ADMIN_OPS_RANGES: { value: AdminOpsRange; label: string }[] = [
  { value: 'LAST_7_DAYS', label: 'Last 7 days' },
  { value: 'LAST_30_DAYS', label: 'Last 30 days' },
  { value: 'THIS_MONTH', label: 'This month' },
  { value: 'LAST_MONTH', label: 'Last month' },
]

export function parseAdminOpsRange(
  value: string | null | undefined,
): AdminOpsRange {
  if (
    value === 'LAST_30_DAYS' ||
    value === 'THIS_MONTH' ||
    value === 'LAST_MONTH' ||
    value === 'LAST_7_DAYS'
  ) {
    return value
  }
  return 'LAST_7_DAYS'
}

export function rangeToHogqlWhere(range: AdminOpsRange): string {
  switch (range) {
    case 'LAST_30_DAYS':
      return 'timestamp >= now() - INTERVAL 30 DAY'
    case 'THIS_MONTH':
      return 'timestamp >= toStartOfMonth(now())'
    case 'LAST_MONTH':
      return 'timestamp >= toStartOfMonth(now() - INTERVAL 1 MONTH) AND timestamp < toStartOfMonth(now())'
    default:
      return 'timestamp >= now() - INTERVAL 7 DAY'
  }
}

/** The period each range is compared with (`resolveAdminOpsWindow` in the API). */
export function comparedWith(range: AdminOpsRange): string {
  switch (range) {
    case 'LAST_30_DAYS':
      return 'the 30 days before'
    case 'THIS_MONTH':
      return 'the same part of last month'
    case 'LAST_MONTH':
      return 'the month before'
    default:
      return 'the 7 days before'
  }
}

/** "Up 50%, was 8". The direction is in words, never in colour alone. */
export function changeWords(count: {
  current: number
  previous?: number | null
  percentChange?: number | null
}): string {
  const { current, previous } = count
  if (previous == null) return ''
  if (current === previous) return 'Same as before'
  if (previous === 0) return 'None before'
  const change = count.percentChange ?? ((current - previous) / previous) * 100
  const rounded = Math.abs(Math.round(change * 10) / 10)
  return `${current > previous ? 'Up' : 'Down'} ${rounded}%, was ${previous}`
}
