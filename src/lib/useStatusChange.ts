'use client'

import { useCallback, useState } from 'react'

import { graphqlErrorMessage } from '@/lib/graphqlErrors'
import { useWaiting } from '@/lib/waitingCounts'

export type Notice = {
  /** A new number for each message, so each one gets its own few seconds. */
  id: number
  tone: 'ok' | 'error'
  text: string
  undo?: () => void
}

/**
 * Saves a report's or a feedback message's new status at once, and offers Undo,
 * which saves the old one again. Saving a status tells nobody, so putting it
 * back is safe.
 */
export function useStatusChange<
  S extends string,
  T extends { id: string; status: S },
>({
  save,
  statusLabel,
  rowLabel,
  onSaved,
}: {
  save: (id: string, status: S) => Promise<T>
  statusLabel: (status: S) => string
  rowLabel: (row: T) => string
  onSaved: (row: T, previous: S) => void
}) {
  const { refresh } = useWaiting()
  const [notice, setNotice] = useState<Notice | null>(null)

  function show(next: Omit<Notice, 'id'>) {
    setNotice((current) => ({ ...next, id: (current?.id ?? 0) + 1 }))
  }

  /** True when it was saved. */
  async function change(row: T, next: S, undoing = false): Promise<boolean> {
    const previous = row.status
    try {
      const saved = await save(row.id, next)
      onSaved(saved, previous)
      refresh()
      show({
        tone: 'ok',
        text: `${saved.status === 'OPEN' ? 'Open again' : statusLabel(saved.status)}: ${rowLabel(saved)}`,
        undo: undoing ? undefined : () => void change(saved, previous, true),
      })
      return true
    } catch (err) {
      show({
        tone: 'error',
        text: `Not saved. ${rowLabel(row)} is still ${statusLabel(previous).toLowerCase()}. ${graphqlErrorMessage(err)}`,
      })
      return false
    }
  }

  const closeNotice = useCallback(() => setNotice(null), [])

  return { change, notice, closeNotice }
}
