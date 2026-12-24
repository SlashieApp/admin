'use client'

import { useCallback, useState } from 'react'

import { graphqlErrorMessage } from '@/lib/graphqlErrors'
import {
  itemShow,
  itemState,
  itemTitle,
  type FeedbackItem,
  type InboxItem,
  type ReportItem,
} from '@/lib/inbox'
import { saveStatus, statusOf, type StatusOf } from '@/lib/inboxData'

export type Notice = {
  /** A new number for each message, so each one gets its own few seconds. */
  id: number
  tone: 'ok' | 'error'
  text: string
  undo?: () => void
  /** It has to be read, so it does not go away by itself. */
  stays?: boolean
}

/** Says one. The next one takes its place. */
export type Say = (notice: Omit<Notice, 'id'>) => void

/** What was just saved or done, one line at a time. */
export function useNotice() {
  const [notice, setNotice] = useState<Notice | null>(null)
  const say = useCallback<Say>(
    (next) => setNotice((current) => ({ ...next, id: (current?.id ?? 0) + 1 })),
    [],
  )
  const closeNotice = useCallback(() => setNotice(null), [])
  /** For a menu, which is gone by the time it could say so. */
  const copy = useCallback(
    async (value: string, what: string) => {
      try {
        await navigator.clipboard.writeText(value)
        say({ tone: 'ok', text: `Copied the ${what}.` })
      } catch {
        say({ tone: 'error', text: `Could not copy the ${what}.` })
      }
    },
    [say],
  )
  return { notice, say, closeNotice, copy }
}

/** `undo`: Undo was pressed. `back`: something settled or seen is to wait again. */
export type StatusMove = 'change' | 'back' | 'undo'

/**
 * Saves a report's or a feedback message's new status at once, and offers Undo,
 * which saves the old one again. Saving a status tells nobody, so putting it
 * back is safe.
 */
export function useStatusChange(
  onSaved: (saved: InboxItem, move: StatusMove) => void,
) {
  const { notice, say, closeNotice } = useNotice()
  const [saving, setSaving] = useState(false)

  async function change(
    item: ReportItem | FeedbackItem,
    next: StatusOf,
    move: StatusMove,
  ) {
    setSaving(true)
    try {
      const saved = await saveStatus(next)
      onSaved(saved, move)
      if (move !== 'change') {
        say({
          tone: 'ok',
          text: move === 'undo' ? 'Taken back.' : 'Back in the inbox.',
        })
        return
      }
      say({
        tone: 'ok',
        text: `${itemState(saved)}: ${itemTitle(saved)}`,
        undo: () => {
          // Once is enough.
          closeNotice()
          void change(saved, statusOf(item), 'undo')
        },
      })
    } catch (err) {
      say({
        tone: 'error',
        text: `Not saved. ${itemTitle(item)} is still ${itemState(item).toLowerCase()}. ${graphqlErrorMessage(err)}`,
      })
    } finally {
      setSaving(false)
    }
  }

  /** The new status of an item. One that is open again waits like a new one. */
  function setStatus(item: ReportItem | FeedbackItem, next: StatusOf) {
    if (saving) return
    const isBack = next.status === 'OPEN' && itemShow(item) !== 'waiting'
    void change(item, next, isBack ? 'back' : 'change')
  }

  return { setStatus, saving, notice, say, closeNotice }
}
