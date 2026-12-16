import type { DocumentNode } from 'graphql'

import type { AdminOpsRange } from '@/lib/opsRange'

/**
 * What a tool may call. GraphQL goes through the panel's operations;
 * analytics goes through the panel's PostHog queries.
 */
export type AdminMcpClient = {
  /** An `@admin` operation, sent with the assistant's AI key. */
  graphql<T>(document: DocumentNode, variables?: object): Promise<T>
  /**
   * An operation anyone may call, sent with no credential. Apollo refuses
   * an AI key on everything that is not `@admin` (BE-165).
   */
  publicGraphql<T>(document: DocumentNode, variables?: object): Promise<T>
  dashboardProduct(range: AdminOpsRange): Promise<unknown>
  personAnalytics(input: {
    userId: string
    email?: string | null
  }): Promise<unknown>
  taskAnalytics(taskId: string): Promise<unknown>
}

/**
 * What Apollo said about a presented key. `unavailable` means it could not
 * be asked or gave an answer this server does not know: nothing runs.
 */
export type AiKeyCheck = 'ok' | 'refused' | 'unavailable'

/** How a request gets its client: only by a key that Apollo accepts. */
export type AdminMcpAccess = {
  checkKey(key: string): Promise<AiKeyCheck>
  clientFor(key: string): AdminMcpClient
}
