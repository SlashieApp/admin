'use client'

import { ArrowDown, ArrowUp, ChevronDown, type LucideIcon } from 'lucide-react'
import { useRef, useState, type ReactNode } from 'react'

import { ChoiceMenu } from '@/components/ChoiceMenu'
import { Layer } from '@/components/Layer'
import type { ListOrder, Sort, SortDir } from '@/lib/listParams'
import { nextSort, orderLabel } from '@/lib/listParams'

export type DataColumn<T> = {
  /** Names its cells for the styles too: `col-budget`. */
  key: string
  header: string
  sortKey?: string
  /** Which way it starts. Dates and numbers start with the highest. */
  firstDir?: SortDir
  className?: string
  render: (row: T) => ReactNode
}

/**
 * A list in one of three shapes, by its own width: a table with every column, a
 * table with the main ones, or rows of two lines. It is one table in all three,
 * and the styles move its cells ("Lists" in globals.css). A cell can have some
 * words for one shape only: `in-table`, `in-rows`.
 *
 * The styles lay it out as a grid, and some browsers then no longer say that it
 * is a table. So each part says it itself, with `role`.
 *
 * While other filters load the old rows stay, dimmed, so nothing jumps while
 * someone types. When it cannot load it says so, and shows no rows that do not
 * match the filters.
 */
export function DataTable<T>({
  name,
  label,
  rows,
  columns,
  rowKey,
  order,
  orders,
  onOrder,
  count,
  loading,
  isOld,
  error,
  onRetry,
  empty,
  openedKey,
  chosenKey,
  onPoint,
  footer,
}: {
  /** Which list it is for the styles: they hold the widths of its columns. */
  name: 'tasks' | 'people'
  label: string
  /** Null until the first answer. */
  rows: T[] | null
  columns: DataColumn<T>[]
  rowKey: (row: T) => string
  order: Sort
  /** The orders with a name, for the shape that has no headings. */
  orders: readonly ListOrder[]
  onOrder: (next: Sort) => void
  /** "10 tasks", over the rows of two lines. */
  count: string
  loading: boolean
  /** The rows are the answer to other filters. */
  isOld: boolean
  error: string | null
  onRetry: () => void
  empty: { icon: LucideIcon; words: string; action?: ReactNode }
  /** The row that was opened last. */
  openedKey: string | null
  /** The row of what is chosen on the map. */
  chosenKey?: string | null
  /** The row under the pointer, or null once there is none. */
  onPoint?: (key: string | null) => void
  footer: ReactNode
}) {
  if (error) return <LoadError error={error} onRetry={onRetry} />
  if (!rows) return <LoadingRows />

  return (
    <div
      className={`list-card is-${name}${isOld ? ' is-old' : ''}`}
      aria-busy={loading}
    >
      <p className="visually-hidden" role="status">
        {loading ? '' : rows.length === 0 ? empty.words : `${rows.length} shown`}
      </p>
      {rows.length === 0 ? (
        <div className="list-empty">
          <empty.icon size={24} aria-hidden />
          <p aria-hidden>{empty.words}</p>
          {empty.action}
        </div>
      ) : (
        <>
          <ListTop
            count={count}
            order={order}
            orders={orders}
            columns={columns}
            onOrder={onOrder}
          />
          <table role="table" aria-label={label} className="list-table">
            <thead role="rowgroup">
              <tr role="row">
                {columns.map((column) => (
                  <Heading
                    key={column.key}
                    column={column}
                    order={order}
                    onOrder={onOrder}
                  />
                ))}
              </tr>
            </thead>
            <tbody role="rowgroup">
              {rows.map((row) => {
                const key = rowKey(row)
                return (
                  <tr
                    key={key}
                    role="row"
                    data-opened={key === openedKey || undefined}
                    data-chosen={key === chosenKey || undefined}
                    onPointerEnter={onPoint && (() => onPoint(key))}
                    onPointerLeave={onPoint && (() => onPoint(null))}
                  >
                    {columns.map((column) => (
                      <td
                        key={column.key}
                        role="cell"
                        className={`col-${column.key}`}
                      >
                        {column.render(row)}
                      </td>
                    ))}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </>
      )}
      {footer}
    </div>
  )
}

/** The name of a column. A press puts the list in its order, or turns it round. */
function Heading<T>({
  column: { key, header, sortKey, firstDir },
  order,
  onOrder,
}: {
  column: DataColumn<T>
  order: Sort
  onOrder: (next: Sort) => void
}) {
  const isSorted = sortKey !== undefined && sortKey === order.sort
  const isUp = order.dir === 'asc'
  const Arrow = isUp ? ArrowUp : ArrowDown
  return (
    <th
      role="columnheader"
      scope="col"
      className={`col-${key}`}
      // Its button is not there in the shape of two lines. Its name still is.
      aria-label={header}
      aria-sort={isSorted ? (isUp ? 'ascending' : 'descending') : undefined}
    >
      {sortKey ? (
        <button
          type="button"
          onClick={() =>
            onOrder(nextSort(order.sort, order.dir, sortKey, firstDir))
          }
        >
          {header}
          {isSorted ? <Arrow size={13} aria-hidden /> : null}
        </button>
      ) : (
        header
      )}
    </th>
  )
}

/** Over the rows of two lines: how many there are, and their order. */
function ListTop<T>({
  count,
  order,
  orders,
  columns,
  onOrder,
}: {
  count: string
  order: Sort
  orders: readonly ListOrder[]
  columns: DataColumn<T>[]
  onOrder: (next: Sort) => void
}) {
  const [open, setOpen] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  const words = orderLabel(orders, order, columns)
  const valueOf = ({ sort, dir }: Sort) => `${sort} ${dir}`

  return (
    <div className="list-top">
      <p>{count}</p>
      <button
        ref={button}
        type="button"
        className="link-button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`Order: ${words}`}
        onClick={() => setOpen(true)}
      >
        {words}
        <ChevronDown size={14} aria-hidden />
      </button>
      <Layer
        open={open}
        onClose={() => setOpen(false)}
        kind="menu"
        label="Order"
        from={button}
      >
        <ChoiceMenu
          label="Order"
          groups={[
            {
              label: 'Order',
              value: valueOf(order),
              options: orders.map((one) => ({
                value: valueOf(one),
                label: one.label,
              })),
              onChoose: (value) => {
                const next = orders.find((one) => valueOf(one) === value)
                if (next) onOrder(next)
                setOpen(false)
              },
            },
          ]}
          note="It covers the rows on this page."
        />
      </Layer>
    </div>
  )
}

function LoadError({
  error,
  onRetry,
}: {
  error: string
  onRetry?: () => void
}) {
  return (
    <div className="banner banner-error load-error" role="alert">
      <p>This list could not be loaded. {error}</p>
      {onRetry ? (
        <button type="button" className="btn" onClick={onRetry}>
          Try again
        </button>
      ) : null}
    </div>
  )
}

/** Before the first answer: about as many rows as a phone shows. */
function LoadingRows() {
  return (
    <div className="list-card" aria-busy="true">
      <p className="visually-hidden" role="status">
        Loading…
      </p>
      <div className="list-wait" aria-hidden>
        {Array.from({ length: 8 }, (_, row) => (
          <div key={row}>
            <span />
            <span />
          </div>
        ))}
      </div>
    </div>
  )
}

/**
 * The list as it was before: a table, or a card for each row that the page
 * draws itself. Reports, Feedback and AI keys keep it until their own redesign.
 */
export function CardTable<T>({
  rows,
  columns,
  rowKey,
  sort,
  dir,
  onSort,
  loading = false,
  error,
  onRetry,
  empty = 'No rows for this filter.',
  renderCard,
  footer,
  selectedKey,
  onRowSelect,
}: {
  /** Null until the first answer. */
  rows: T[] | null
  columns: DataColumn<T>[]
  rowKey: (row: T) => string
  sort?: string
  dir?: SortDir
  onSort?: (key: string) => void
  loading?: boolean
  error?: string | null
  onRetry?: () => void
  empty?: string
  renderCard?: (row: T) => ReactNode
  footer?: ReactNode
  selectedKey?: string | null
  onRowSelect?: (row: T) => void
}) {
  if (error) return <LoadError error={error} onRetry={onRetry} />

  if (!rows) {
    return (
      <div aria-busy="true">
        <p className="visually-hidden" role="status">
          Loading…
        </p>
        <div className="skeleton-card" aria-hidden />
      </div>
    )
  }

  return (
    <div
      className={loading ? 'table-block is-loading' : 'table-block'}
      aria-busy={loading}
    >
      <p className="visually-hidden" role="status">
        {loading ? '' : rows.length === 0 ? empty : `${rows.length} shown`}
      </p>
      {rows.length === 0 ? (
        <p className="muted empty-state" aria-hidden>
          {empty}
        </p>
      ) : (
        <>
          {renderCard ? (
            <div className="data-cards">
              {rows.map((row) => {
                const key = rowKey(row)
                const selected = selectedKey === key
                return (
                  <article
                    key={key}
                    className={selected ? 'data-card is-selected' : 'data-card'}
                    onClick={() => onRowSelect?.(row)}
                  >
                    {renderCard(row)}
                  </article>
                )
              })}
            </div>
          ) : null}
          <div className="data-table-wrap">
            <table
              className={onRowSelect ? 'data-table is-selectable' : 'data-table'}
            >
              <thead>
                <tr>
                  {columns.map((column) => {
                    const sortable = Boolean(column.sortKey && onSort)
                    const active = sort === column.sortKey
                    return (
                      <th key={column.key} className={column.className}>
                        {sortable ? (
                          <button
                            type="button"
                            className={active ? 'th-sort is-active' : 'th-sort'}
                            onClick={() => onSort?.(column.sortKey!)}
                          >
                            {column.header}
                            <span aria-hidden>
                              {active ? (dir === 'asc' ? ' ↑' : ' ↓') : ''}
                            </span>
                          </button>
                        ) : (
                          column.header
                        )}
                      </th>
                    )
                  })}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const key = rowKey(row)
                  const selected = selectedKey === key
                  return (
                    <tr
                      key={key}
                      className={selected ? 'is-selected' : undefined}
                      onClick={() => onRowSelect?.(row)}
                    >
                      {columns.map((column) => (
                        <td key={column.key} className={column.className}>
                          {column.render(row)}
                        </td>
                      ))}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          {footer}
        </>
      )}
    </div>
  )
}
