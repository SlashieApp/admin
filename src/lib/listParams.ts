export const TABLE_PAGE_SIZES = [25, 50, 100] as const
export const DEFAULT_TABLE_PAGE_SIZE = 25

export type SortDir = 'asc' | 'desc'
export type TriState = 'all' | 'yes' | 'no'

export function parseOptionalString(
  value: string | null | undefined,
): string {
  return value?.trim() ?? ''
}

export function parsePageSize(
  value: string | null | undefined,
  fallback = DEFAULT_TABLE_PAGE_SIZE,
): number {
  const parsed = Number.parseInt(value ?? '', 10)
  if ((TABLE_PAGE_SIZES as readonly number[]).includes(parsed)) return parsed
  return fallback
}

export function parseSortDir(value: string | null | undefined): SortDir {
  return value === 'asc' ? 'asc' : 'desc'
}

export function parseOptionalNumber(
  value: string | null | undefined,
): number | null {
  const raw = value?.trim()
  if (!raw) return null
  const parsed = Number(raw)
  return Number.isFinite(parsed) ? parsed : null
}

/** An amount as people type it: "£1,250" is 1250. Null for anything else. */
export function parseMoney(value: string | null | undefined): number | null {
  const amount = parseOptionalNumber(value?.replace(/[£,\s]/g, ''))
  return amount !== null && amount >= 0 ? amount : null
}

/** A day such as `2026-12-01`. A year half typed, such as 0202, is none yet. */
export function parseDateInput(value: string | null | undefined): string {
  const raw = value?.trim() ?? ''
  return /^[1-9]\d{3}-\d{2}-\d{2}$/.test(raw) ? raw : ''
}

export function parseTriState(value: string | null | undefined): TriState {
  if (value === '1' || value === 'yes' || value === 'true') return 'yes'
  if (value === '0' || value === 'no' || value === 'false') return 'no'
  return 'all'
}

export function triStateToParam(value: TriState): string | null {
  if (value === 'yes') return '1'
  if (value === 'no') return '0'
  return null
}

/** Start of a YYYY-MM-DD day in UTC, for inclusive `createdAfter` API bounds. */
export function dayStartIso(day: string): string | undefined {
  return day ? `${day}T00:00:00.000Z` : undefined
}

/** End of a YYYY-MM-DD day in UTC, for inclusive `createdBefore` API bounds. */
export function dayEndIso(day: string): string | undefined {
  return day ? `${day}T23:59:59.999Z` : undefined
}

export function compareValues(
  left: unknown,
  right: unknown,
  dir: SortDir,
): number {
  const sign = dir === 'asc' ? 1 : -1
  if (left == null && right == null) return 0
  if (left == null) return 1
  if (right == null) return -1
  if (typeof left === 'number' && typeof right === 'number') {
    return (left - right) * sign
  }
  return String(left).localeCompare(String(right), undefined, {
    numeric: true,
    sensitivity: 'base',
  }) * sign
}

export function sortRows<T>(
  rows: T[],
  sort: string,
  dir: SortDir,
  getValue: (row: T, key: string) => unknown,
): T[] {
  if (!sort) return rows
  return [...rows].sort((a, b) =>
    compareValues(getValue(a, sort), getValue(b, sort), dir),
  )
}

export type Sort = { sort: string; dir: SortDir }

/** The column pressed again turns round. `first` is how a column starts. */
export function nextSort(
  currentSort: string,
  currentDir: SortDir,
  key: string,
  first: SortDir = 'asc',
): Sort {
  if (currentSort === key) {
    return { sort: key, dir: currentDir === 'desc' ? 'asc' : 'desc' }
  }
  return { sort: key, dir: first }
}

/** An order that a list offers by name. */
export type ListOrder = Sort & { label: string }

/**
 * The order of a list. With no order in the address it is the API's own, the
 * only one that covers every page: `own` is the column that shows it.
 */
export function sortInUse(filters: Sort, own: string): Sort {
  return filters.sort ? filters : { sort: own, dir: 'desc' }
}

/** What goes in the address for an order: nothing for the API's own. */
export function sortToKeep(order: Sort, own: string): Sort {
  return order.sort === own && order.dir === 'desc'
    ? { sort: '', dir: 'desc' }
    : { sort: order.sort, dir: order.dir }
}

/** The name of an order. `By budget` for one that has no name of its own. */
export function orderLabel(
  orders: readonly ListOrder[],
  { sort, dir }: Sort,
  columns: readonly { sortKey?: string; header: string }[],
): string {
  const named = orders.find((order) => order.sort === sort && order.dir === dir)
  if (named) return named.label
  const column = columns.find((one) => one.sortKey === sort)
  return `By ${(column?.header ?? sort).toLowerCase()}`
}

/** The same under the list, and whether it covers more than this page. */
export function orderWords(label: string, isOwn: boolean): string {
  const words = label.charAt(0).toLowerCase() + label.slice(1)
  return isOwn ? words : `${words}, this page only`
}

export function setParam(
  params: URLSearchParams,
  key: string,
  value: string | number | null | undefined,
) {
  if (value == null) return
  const text = String(value).trim()
  if (!text) return
  params.set(key, text)
}
