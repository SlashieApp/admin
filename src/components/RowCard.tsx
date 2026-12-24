'use client'

import Link from 'next/link'
import type { ReactNode } from 'react'

import { useFirstRows } from '@/lib/useFirstRows'

type RowsProps<T> = {
  /** What the rows are, for a screen reader. */
  label: string
  rows: readonly T[]
  /** Said when there are none, or drawn. */
  none: ReactNode
  /** Said under them. */
  note?: string
  className: string
  children: (row: T) => ReactNode
}

/** Rows in a card. `children` draws what is in one. */
export function Rows<T extends { id: string }>({
  label,
  rows,
  none,
  note,
  className,
  children,
}: RowsProps<T>) {
  const { list, shown, hasMore, showAll } = useFirstRows<T, HTMLUListElement>(rows)
  if (rows.length === 0) {
    return typeof none === 'string' ? <p className="card-none">{none}</p> : none
  }

  return (
    <>
      <ul ref={list} className={className} aria-label={label}>
        {shown.map((row) => (
          <li key={row.id} tabIndex={-1}>
            {children(row)}
          </li>
        ))}
      </ul>
      {hasMore ? (
        <button type="button" className="card-more" onClick={showAll}>
          Show all {rows.length}
        </button>
      ) : null}
      {note ? <p className="card-note">{note}</p> : null}
    </>
  )
}

/** The same as a card of its own, where a tab already says what they are. */
export function RowCard<T extends { id: string }>(props: RowsProps<T>) {
  return (
    <div className="card">
      <Rows {...props} />
    </div>
  )
}

export type SmallRow = {
  id: string
  href: string
  title: string
  state: ReactNode
  /** Quieter: under the title, or in a column of its own. */
  about: string
  /** At the end of the line: a price, or a day. */
  end: ReactNode
}

/** Rows that each open a page. The link in a row covers all of it. */
export function SmallList({
  label,
  rows,
  none,
  note,
}: {
  label: string
  rows: readonly SmallRow[]
  none: string
  note?: string
}) {
  return (
    <RowCard
      label={label}
      rows={rows}
      none={none}
      note={note}
      className="small-list"
    >
      {(row) => (
        <>
          <Link href={row.href} className="row-name">
            {row.title}
          </Link>
          <span className="small-state">{row.state}</span>
          <span className="small-about">{row.about}</span>
          <span className="small-end">{row.end}</span>
        </>
      )}
    </RowCard>
  )
}
