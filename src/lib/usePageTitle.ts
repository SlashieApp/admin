'use client'

import { useEffect } from 'react'

import { pageTitle } from '@/lib/pageTitle'

/**
 * Names the browser tab after what is open, once the page knows it. Until then
 * the tab has the title of the page's own `metadata`.
 */
export function usePageTitle(name: string | null | undefined) {
  useEffect(() => {
    if (!name) return
    const before = document.title
    const mine = pageTitle(name)
    document.title = mine
    return () => {
      // The next page may have its own title by now. That one stays.
      if (document.title === mine) document.title = before
    }
  }, [name])
}
