'use client'

import type { AdminWaitingCountsQuery } from '@codegen/schema'
import { usePathname } from 'next/navigation'
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'

import { AdminWaitingCounts } from '@/graphql/operations'
import { apolloClient } from '@/lib/apollo'
import { toWaitingCounts, type WaitingCounts } from '@/lib/waiting'

type WaitingContextValue = {
  /** Null until they are known. Never shown as 0 before then. */
  counts: WaitingCounts | null
  /** Ask again, after something was settled. */
  refresh: () => void
}

const WaitingContext = createContext<WaitingContextValue>({
  counts: null,
  refresh: () => {},
})

/** Coming back to the tab asks again when the counts are older than this. */
const STALE_MS = 60_000

async function loadWaitingCounts(): Promise<WaitingCounts | null> {
  const result = await apolloClient.query<AdminWaitingCountsQuery>({
    query: AdminWaitingCounts,
    fetchPolicy: 'no-cache',
  })
  return result.data ? toWaitingCounts(result.data) : null
}

/** One copy of the counts for the whole panel, for a signed-in admin. */
export function WaitingProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const [counts, setCounts] = useState<WaitingCounts | null>(null)
  const askedAt = useRef(0)
  const asks = useRef(0)

  const refresh = useCallback(() => {
    const ask = ++asks.current
    askedAt.current = Date.now()
    loadWaitingCounts().then(
      (next) => {
        // A slower, older answer never replaces a newer one.
        if (next && ask === asks.current) setCounts(next)
      },
      // The pages say when something cannot be loaded. The menu keeps the last
      // counts it had, or shows none.
      () => {},
    )
  }, [])

  // Moving between pages is when work gets settled, so ask again then.
  useEffect(() => {
    refresh()
  }, [pathname, refresh])

  useEffect(() => {
    function onVisible() {
      if (document.visibilityState !== 'visible') return
      if (Date.now() - askedAt.current > STALE_MS) refresh()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [refresh])

  const value = useMemo(() => ({ counts, refresh }), [counts, refresh])
  return (
    <WaitingContext.Provider value={value}>{children}</WaitingContext.Provider>
  )
}

export function useWaiting(): WaitingContextValue {
  return useContext(WaitingContext)
}
