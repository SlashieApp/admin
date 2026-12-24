'use client'

import { useState } from 'react'

import { inboxDrafts } from '@/lib/inboxDrafts'

/** What is typed for one thing, and kept while another page is open (`inboxDrafts`). */
export function useDraft<T extends object>(key: string, start: T) {
  const [draft, setDraft] = useState<T>(() => inboxDrafts.of<T>(key) ?? start)
  function change(patch: Partial<T>) {
    const next = { ...draft, ...patch }
    inboxDrafts.keep(key, next)
    setDraft(next)
  }
  /** From now on it says this, and nothing of it is kept. */
  function startOver(next: T) {
    inboxDrafts.drop(key)
    setDraft(next)
  }
  return [draft, change, startOver] as const
}
