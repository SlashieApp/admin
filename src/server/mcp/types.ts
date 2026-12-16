import type { DocumentNode } from 'graphql'

import type { AdminOpsRange } from '@/lib/opsRange'

/**
 * What a tool may call. GraphQL goes through the panel's operations;
 * analytics goes through the panel's PostHog queries.
 */
export type AdminMcpClient = {
  graphql<T>(document: DocumentNode, variables?: object): Promise<T>
  dashboardProduct(range: AdminOpsRange): Promise<unknown>
  personAnalytics(input: {
    userId: string
    email?: string | null
  }): Promise<unknown>
  taskAnalytics(taskId: string): Promise<unknown>
}
