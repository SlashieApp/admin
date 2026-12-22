import type { ReactNode } from 'react'

import type { SortDir } from '@/lib/listParams'

export type DataColumn<T> = {
  key: string
  header: string
  sortKey?: string
  className?: string
  render: (row: T) => ReactNode
}

/**
 * A list as a table, or as cards on a phone. While it loads again the old rows
 * stay, dimmed, so nothing jumps while someone types. When it cannot load it
 * says so instead of showing a list that does not match the filters.
 */
export function DataTable<T>({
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
  if (error) {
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
