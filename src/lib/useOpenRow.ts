'use client'

import { useCallback, useEffect, useState } from 'react'

import { useAgentChanges } from '@/lib/ai/agent'
import { graphqlErrorMessage } from '@/lib/graphqlErrors'

type Read<T> = { id: string; row: T | null; error: string | null }

/**
 * Something read by its id: what a link opens, or what else has to be known
 * about it. What is there stays while it is read again.
 */
export function useOpenRow<T>({
  id,
  load,
}: {
  /** Null while there is nothing to read. */
  id: string | null
  /** The same function each time, or it is read again. */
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

  /** Reads it again, with what is there still on the page. */
  const reload = useCallback(() => setAttempt((count) => count + 1), [])

  /** The same after a failure: that goes away first. */
  const retry = useCallback(() => {
    setRead(null)
    reload()
  }, [reload])

  /** It was saved, so it shows what the API kept. */
  const replace = useCallback((change: (row: T) => T) => {
    setRead((current) =>
      current?.row ? { ...current, row: change(current.row) } : current,
    )
  }, [])

  return {
    row: answer?.row ?? null,
    loading: id !== null && !answer,
    /** Read, and there is none. */
    missing: answer !== null && !answer.row && !answer.error,
    error: answer?.error ?? null,
    reload,
    retry,
    replace,
  }
}
