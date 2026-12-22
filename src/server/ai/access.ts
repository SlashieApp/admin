import 'server-only'

import { getServerAuthToken } from '@/server/auth'
import { createAdminMcpClient } from '@/server/mcp/client'

import type { AgentAccess } from './http'
import { openLlmKey } from './llmKey'
import { LLM_ADAPTERS } from './providers'

/** The real thing behind the `/api/ai` routes. */
export const agentAccess: AgentAccess = {
  token: getServerAuthToken,
  openKey: openLlmKey,
  // The admin MCP's own client, with the admin's sign-in instead of an AI key.
  clientFor: createAdminMcpClient,
  adapterFor: (provider) => LLM_ADAPTERS[provider],
}
