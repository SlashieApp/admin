import 'server-only'

import type { DocumentNode } from 'graphql'

import { AdminAiKeyCheck } from '@/graphql/operations'
import type { AdminOpsRange } from '@/lib/opsRange'
import { serverGraphql } from '@/server/graphql'
import {
  fetchDashboardProductMetrics,
  fetchPersonAnalytics,
  fetchTaskAnalytics,
} from '@/server/posthog'

import { aiKeyCheckFromError } from './keyCheck'
import type { AdminMcpAccess, AdminMcpClient, AiKeyCheck } from './types'

/**
 * Asks Apollo whether the key works (`adminAiKeyCheck`, BE-165). Apollo
 * holds the keys; this server stores nothing and compares nothing itself.
 */
export async function checkAiKey(key: string): Promise<AiKeyCheck> {
  try {
    await serverGraphql(AdminAiKeyCheck, undefined, key)
    return 'ok'
  } catch (error) {
    return aiKeyCheckFromError(error)
  }
}

/**
 * A client for one request. Admin operations carry the assistant's own key,
 * so Apollo checks it again on every call and records what the key did.
 */
export function createAdminMcpClient(key: string): AdminMcpClient {
  return {
    graphql<T>(document: DocumentNode, variables?: object) {
      return serverGraphql<T>(
        document,
        variables as Record<string, unknown> | undefined,
        key,
      )
    },
    publicGraphql<T>(document: DocumentNode, variables?: object) {
      return serverGraphql<T>(
        document,
        variables as Record<string, unknown> | undefined,
        null,
      )
    },
    dashboardProduct(range: AdminOpsRange) {
      return fetchDashboardProductMetrics(range, key)
    },
    personAnalytics(input: { userId: string; email?: string | null }) {
      return fetchPersonAnalytics(input, key)
    },
    taskAnalytics(taskId: string) {
      return fetchTaskAnalytics(taskId, key)
    },
  }
}

export const adminMcpAccess: AdminMcpAccess = {
  checkKey: checkAiKey,
  clientFor: createAdminMcpClient,
}
