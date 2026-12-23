'use client'

import { useEffect, useRef } from 'react'

/**
 * For a part of the page whose buttons can go away once they are pressed: a
 * saved form, a deleted row. When the focus goes with one, this part gets it,
 * so the next Tab starts here and not at the top of the page.
 *
 * Give the element `tabIndex={-1}` too.
 */
export function useKeptFocus<T extends HTMLElement>() {
  const ref = useRef<T>(null)

  useEffect(() => {
    const part = ref.current
    if (!part) return
    let last: EventTarget | null = null

    function remember(event: FocusEvent) {
      last = event.target
    }
    const removed = new MutationObserver(() => {
      if (!(last instanceof Element) || last.isConnected) return
      last = null
      if (document.activeElement === document.body) {
        part?.focus({ preventScroll: true })
      }
    })

    part.addEventListener('focusin', remember)
    removed.observe(part, { childList: true, subtree: true })
    return () => {
      part.removeEventListener('focusin', remember)
      removed.disconnect()
    }
  }, [])

  return ref
}
