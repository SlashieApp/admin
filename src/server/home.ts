import 'server-only'

import { cache } from 'react'

import { AdminOpsSummary, AdminWebsiteStats } from '@/graphql/operations'
import { readPile } from '@/lib/inboxPile'
import { needsYou, type NeedsYou } from '@/lib/needsYou'
import type { AdminOpsRange } from '@/lib/opsRange'
import { WAITING_KINDS } from '@/lib/waiting'
import { londonToday } from '@/lib/workingDays'
import type {
  AdminOpsSummaryQuery,
  AdminWebsiteStatsQuery,
} from '@codegen/schema'

import { getServerAuthToken } from './auth'
import { serverGraphql } from './graphql'

/*
 * What Home shows. Two of its cards can show parts of one answer: `cache` asks
 * for that once for the whole page.
 */

/** What was asked for, or why it is not here. A failure is never said as a 0. */
export type Loaded<T> = { data: T; error: null } | { data: null; error: string }

async function load<T>(
  read: (token: string) => Promise<T>,
): Promise<Loaded<T>> {
  const token = await getServerAuthToken()
  if (!token) return { data: null, error: 'Sign in again to see it.' }
  try {
    return { data: await read(token), error: null }
  } catch (error) {
    return {
      data: null,
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/** All that waits, so that the most urgent is first and not the newest. */
export const loadNeedsYou = cache(async (): Promise<NeedsYou> => {
  const read = await Promise.all(
    WAITING_KINDS.map(async (kind) => {
      const pile = await load((token) =>
        readPile(kind, (query, variables) =>
          serverGraphql(query, variables, token),
        ),
      )
      return { kind, ...pile }
    }),
  )
  return needsYou(read, londonToday())
})

/** Counted from Slashie's own records, so these are exact. */
export const loadOps = cache((range: AdminOpsRange) =>
  load(async (token) => {
    const { adminOpsSummary } = await serverGraphql<AdminOpsSummaryQuery>(
      AdminOpsSummary,
      { range },
      token,
    )
    return adminOpsSummary
  }),
)

/** From the website's analytics, which only see people who said yes to them. */
export const loadWebsite = cache((range: AdminOpsRange) =>
  load(async (token) => {
    const { adminWebsiteStats } = await serverGraphql<AdminWebsiteStatsQuery>(
      AdminWebsiteStats,
      { range },
      token,
    )
    if (adminWebsiteStats.error) throw new Error(adminWebsiteStats.error)
    return adminWebsiteStats
  }),
)
