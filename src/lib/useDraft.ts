'use client'

import { useState } from 'react'

import { inboxDrafts } from '@/lib/inboxDrafts'

/** What is typed for one item (`inboxDrafts`). */
export function useDraft<T extends object>(key: string, start: T) {
  const [draft, setDraft] = useState<T>(() => inboxDrafts.of<T>(key) ?? start)
  function change(patch: Partial<T>) {
    const next = { ...draft, ...patch }
    inboxDrafts.keep(key, next)
    setDraft(next)
  }
  return [draft, change] as const
}
