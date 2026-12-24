'use client'

import type { ReactNode } from 'react'

import { useFirstRows } from '@/lib/useFirstRows'

export type TimeLineItem = {
  id: string
  title: string
  body?: string | null
  /** When it was, and where it is written down. */
  note: ReactNode
}

/** What happened, newest first. */
export function TimeLine({
  label,
  items,
}: {
  /** For a screen reader. */
  label: string
  items: readonly TimeLineItem[]
}) {
  const { list, shown, hasMore, showAll } = useFirstRows<
    TimeLineItem,
    HTMLOListElement
  >(items)
  return (
    <>
      <ol ref={list} className="time-line" aria-label={label}>
        {shown.map((item) => (
          <li key={item.id} tabIndex={-1}>
            <strong>{item.title}</strong>
            {item.body ? <p>{item.body}</p> : null}
            <span className="time-note">{item.note}</span>
          </li>
        ))}
      </ol>
      {hasMore ? (
        <button type="button" className="card-more" onClick={showAll}>
          Show all {items.length}
        </button>
      ) : null}
    </>
  )
}
