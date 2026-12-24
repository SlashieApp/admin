'use client'

import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'

/** Rows of a long list that are shown before anyone asks for the rest. */
export const ROWS_SHOWN = 10

/**
 * The first rows of a list, and the rest once they are asked for. The button
 * that asks goes away then, so the first of the new rows gets the focus. A row
 * with no link in it needs `tabIndex={-1}` for that.
 */
export function useFirstRows<Row, List extends HTMLElement>(
  rows: readonly Row[],
) {
  const list = useRef<List>(null)
  const [all, setAll] = useState(false)

  function showAll() {
    flushSync(() => setAll(true))
    const next = list.current?.children[ROWS_SHOWN]
    const link = next?.querySelector<HTMLElement>('a, button')
    if (link) link.focus()
    else if (next instanceof HTMLElement) next.focus()
  }

  return {
    list,
    shown: all ? rows : rows.slice(0, ROWS_SHOWN),
    hasMore: !all && rows.length > ROWS_SHOWN,
    showAll,
  }
}
