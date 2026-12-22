'use client'

import { useCallback, useEffect, useState } from 'react'

import { useAgentChanges } from '@/lib/ai/agent'
import { graphqlErrorMessage } from '@/lib/graphqlErrors'

/**
 * One page of a list. It loads again when `load` changes, so wrap `load` in
 * `useCallback` over the filters it sends, and when the AI agent has changed
 * something. The last rows stay until the next
 * ones arrive. After a failed load there are none, so an old list is never read
 * as the answer to a new filter.
 */
export function useListPage<T>(
  load: () => Promise<{ items: T[]; nextCursor?: string | null }>,
) {
  /** Null until there is an answer. An empty list is an answer. */
  const [rows, setRows] = useState<T[] | null>(null)
  const [nextCursor, setNextCursor] = useState<string | null>(null)
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const agentChanges = useAgentChanges()

  useEffect(() => {
    let cancelled = false
    async function run() {
      setBusy(true)
      setError(null)
      try {
        const page = await load()
        if (cancelled) return
        setRows(page.items)
        setNextCursor(page.nextCursor ?? null)
      } catch (err) {
        if (cancelled) return
        setRows(null)
        setNextCursor(null)
        setError(graphqlErrorMessage(err))
      } finally {
        if (!cancelled) setBusy(false)
      }
    }
    void run()
    return () => {
      cancelled = true
    }
  }, [load, attempt, agentChanges])

  const retry = useCallback(() => setAttempt((count) => count + 1), [])

  return { rows, setRows, nextCursor, busy, error, retry }
}
