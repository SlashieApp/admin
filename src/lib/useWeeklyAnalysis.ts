'use client'

import type {
  AdminRefreshWeeklyAnalysisMutation,
  AdminWeeklyAnalysisQuery,
} from '@codegen/schema'
import { useCallback, useEffect, useState } from 'react'

import {
  AdminRefreshWeeklyAnalysis,
  AdminWeeklyAnalysis,
} from '@/graphql/operations'
import { apolloClient } from '@/lib/apollo'
import { githubErrorWords } from '@/lib/githubErrors'

export type WeeklyAnalysis = AdminWeeklyAnalysisQuery['adminWeeklyAnalysis']

const FRESH = { fetchPolicy: 'no-cache' } as const

/** Writing one takes a minute or so, so it need not be asked about more often. */
const ASK_AGAIN_MS = 5_000

/**
 * The AI's analysis of the progress pages. To read it is enough to have a new
 * one written when the last is a week old. While one is being written this asks
 * again until it is there.
 */
export function useWeeklyAnalysis() {
  const [weekly, setWeekly] = useState<WeeklyAnalysis | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isAsking, setIsAsking] = useState(false)
  const [reads, setReads] = useState(0)

  useEffect(() => {
    let dropped = false
    let timer: number | undefined
    async function read() {
      try {
        const { data } = await apolloClient.query<AdminWeeklyAnalysisQuery>({
          query: AdminWeeklyAnalysis,
          ...FRESH,
        })
        if (dropped || !data) return
        setWeekly(data.adminWeeklyAnalysis)
        setError(null)
        if (data.adminWeeklyAnalysis.state === 'WRITING') {
          timer = window.setTimeout(read, ASK_AGAIN_MS)
        }
      } catch (err) {
        if (!dropped) setError(githubErrorWords(err))
      }
    }
    void read()
    return () => {
      dropped = true
      window.clearTimeout(timer)
    }
  }, [reads])

  const retry = useCallback(() => {
    setError(null)
    setReads((count) => count + 1)
  }, [])

  /** Has a new one written now, also when the last is not a week old. */
  const refresh = useCallback(async () => {
    setIsAsking(true)
    try {
      const { data } =
        await apolloClient.mutate<AdminRefreshWeeklyAnalysisMutation>({
          mutation: AdminRefreshWeeklyAnalysis,
          ...FRESH,
        })
      if (data) setWeekly(data.adminRefreshWeeklyAnalysis)
      retry()
    } catch (err) {
      setError(githubErrorWords(err))
    } finally {
      setIsAsking(false)
    }
  }, [retry])

  return {
    weekly,
    error,
    /** One is being written, or was just asked for. */
    isWriting: isAsking || weekly?.state === 'WRITING',
    retry,
    refresh,
  }
}
