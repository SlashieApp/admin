'use client'

import { useEffect, useReducer, useTransition } from 'react'

const LOOK_AGAIN_MS = 200

/**
 * `useTransition` for what waits until the server has answered again.
 *
 * React can miss a part of the answer that comes while it draws the page
 * (github.com/react/react/issues/37805, no longer so in Next.js 16.5.3). The page
 * then waited on until something else on it changed. So while it waits, something
 * does.
 */
export function useServerTransition() {
  const [isWaiting, start] = useTransition()
  const [, lookAgain] = useReducer((looks: number) => looks + 1, 0)

  useEffect(() => {
    if (!isWaiting) return
    const timer = setInterval(lookAgain, LOOK_AGAIN_MS)
    return () => clearInterval(timer)
  }, [isWaiting])

  return [isWaiting, start] as const
}
