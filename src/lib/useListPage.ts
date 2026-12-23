'use client'

import {
  useCallback,
  useEffect,
  useEffectEvent,
  useState,
} from 'react'

import { useAgentChanges } from '@/lib/ai/agent'
import { graphqlErrorMessage } from '@/lib/graphqlErrors'
import { listMemory } from '@/lib/listMemory'

type Page<T> = { key: string; items: T[]; nextCursor: string | null }

/**
 * One page of a list. It loads again when `key` changes, and when the AI agent
 * has changed something. `key` is the address of these rows, without their
 * order: the rows of an address that was open before show at once, while they
 * are asked for again. Else the last rows stay until the next ones arrive.
 * After a failed load there are none, so an old list is never read as the
 * answer to a new filter.
 */
export function useListPage<T>(
  key: string,
  load: () => Promise<{ items: T[]; nextCursor?: string | null }>,
) {
  /** Null until there is an answer. An empty list is an answer. */
  const [page, setPage] = useState(() => listMemory.pageAt<Page<T>>(key))
  const [asked, setAsked] = useState(key)
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const agentChanges = useAgentChanges()
  const read = useEffectEvent(load)

  if (asked !== key) {
    setAsked(key)
    setBusy(true)
    const kept = listMemory.pageAt<Page<T>>(key)
    if (kept) setPage(kept)
  }

  useEffect(() => {
    let dropped = false
    async function run() {
      setBusy(true)
      setError(null)
      try {
        const { items, nextCursor = null } = await read()
        if (!dropped) setPage({ key, items, nextCursor })
      } catch (err) {
        if (dropped) return
        setPage(null)
        setError(graphqlErrorMessage(err))
      } finally {
        if (!dropped) setBusy(false)
      }
    }
    void run()
    return () => {
      dropped = true
    }
  }, [key, attempt, agentChanges])

  useEffect(() => {
    if (page) listMemory.keepPage(page.key, page)
  }, [page])

  const retry = useCallback(() => setAttempt((count) => count + 1), [])

  const setRows = useCallback(
    (change: (rows: T[]) => T[]) =>
      setPage((last) => last && { ...last, items: change(last.items) }),
    [],
  )

  return {
    rows: page?.items ?? null,
    setRows,
    nextCursor: page?.nextCursor ?? null,
    busy,
    /** These rows are the answer to other filters, or another page. */
    isOld: page !== null && page.key !== key,
    error,
    retry,
  }
}
