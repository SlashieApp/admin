import 'server-only'

import type { DocumentNode } from 'graphql'

import type { AdminOpsRange } from '@/lib/opsRange'
import { serverGraphql } from '@/server/graphql'
import {
  fetchDashboardProductMetrics,
  fetchPersonAnalytics,
  fetchTaskAnalytics,
} from '@/server/posthog'

import { adminGraphqlToken } from './auth'
import type { AdminMcpClient } from './types'

/** Stateless client. The JWT is read on each call so a cold start sees the current env. */
export function createAdminMcpClient(): AdminMcpClient {
  return {
    graphql<T>(document: DocumentNode, variables?: object) {
      return serverGraphql<T>(
        document,
        variables as Record<string, unknown> | undefined,
        adminGraphqlToken(),
      )
    },
    dashboardProduct(range: AdminOpsRange) {
      return fetchDashboardProductMetrics(range)
    },
    personAnalytics(input: { userId: string; email?: string | null }) {
      return fetchPersonAnalytics(input)
    },
    taskAnalytics(taskId: string) {
      return fetchTaskAnalytics(taskId)
    },
  }
}
