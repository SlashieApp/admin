'use client'

import { useCallback, useEffect, useState } from 'react'

import { listMemory } from '@/lib/listMemory'

/**
 * Remembers how a list is left, for the way back to it (`BackLink`), and which
 * row was opened last. After that way back the row is in view again.
 */
export function useListPlace(
  /** The list's own address, such as `/tasks`. */
  root: string,
  /** The same with its filters, its order and its page. */
  address: string,
  hasRows: boolean,
) {
  const [openedId, setOpenedId] = useState(() => listMemory.openedIn(root))

  // As the browser has it. A link can name the same filters in another order,
  // and the way back has to know its own step again.
  useEffect(() => {
    const { pathname, search } = window.location
    listMemory.left(root, pathname + search)
  }, [root, address])

  useEffect(() => {
    if (!hasRows || !listMemory.cameBackTo(root)) return
    document
      .querySelector('[data-opened]')
      ?.scrollIntoView({ block: 'center', behavior: 'instant' })
  }, [root, hasRows])

  const open = useCallback(
    (id: string) => {
      listMemory.open(root, id)
      setOpenedId(id)
    },
    [root],
  )

  return { openedId, open }
}
