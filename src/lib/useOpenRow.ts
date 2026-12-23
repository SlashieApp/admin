'use client'

import { useCallback, useEffect, useState } from 'react'

import { useAgentChanges } from '@/lib/ai/agent'
import { graphqlErrorMessage } from '@/lib/graphqlErrors'

type Read<T> = { id: string; row: T | null; error: string | null }

/**
 * The row a link opens, wherever it is in the list. When the page of the list
 * has it, it shows at once. It is also read by its id, so it stays open when
 * the list goes to another page or filter.
 */
export function useOpenRow<T extends { id: string }>({
  id,
  rows,
  load,
}: {
  id: string | null
  /** The page of the list that is loaded now. */
  rows: T[] | null
  load: (id: string) => Promise<T | null>
}) {
  const [read, setRead] = useState<Read<T> | null>(null)
  const [attempt, setAttempt] = useState(0)
  const agentChanges = useAgentChanges()

  useEffect(() => {
    if (!id) return
    const wanted = id
    let cancelled = false
    async function run() {
      try {
        const row = await load(wanted)
        if (!cancelled) setRead({ id: wanted, row, error: null })
      } catch (err) {
        if (cancelled) return
        const error = graphqlErrorMessage(err)
        // What is already open stays open.
        setRead((current) =>
          current?.id === wanted && current.row
            ? current
            : { id: wanted, row: null, error },
        )
      }
    }
    void run()
    return () => {
      cancelled = true
    }
  }, [id, load, attempt, agentChanges])

  const answer = read?.id === id ? read : null
  const row = rows?.find((item) => item.id === id) ?? answer?.row ?? null

  const retry = useCallback(() => {
    setRead(null)
    setAttempt((count) => count + 1)
  }, [])

  /** The open row was saved, so it shows what the API kept. */
  const replace = useCallback((saved: T) => {
    setRead((current) =>
      current?.id === saved.id ? { ...current, row: saved } : current,
    )
  }, [])

  return {
    row,
    /** Not in the list, and still being read. */
    loading: id !== null && !row && !answer,
    /** Read, and there is no such row. */
    missing: !row && answer !== null && answer.error === null,
    error: row ? null : (answer?.error ?? null),
    retry,
    replace,
  }
}
