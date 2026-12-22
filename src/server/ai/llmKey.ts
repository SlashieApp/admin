import 'server-only'

import type { AdminOpenLlmKeyMutation, LlmProvider } from '@codegen/schema'

import { AdminOpenLlmKey } from '@/graphql/operations'
import { serverGraphql } from '@/server/graphql'

import { AgentError } from './errors'

const SECRET_SETTING = 'ADMIN_SERVER_SECRET'
const SECRET_HEADER = 'x-admin-server-secret'

const NOT_SET_UP = `The AI agent is not set up on this server yet. It needs the ${SECRET_SETTING} setting, with the same value in the API and in the admin panel.`

const REASONS: Record<string, [message: string, status: number]> = {
  LLM_KEY_SERVER_ONLY: [NOT_SET_UP, 503],
  UNAUTHENTICATED: ['Your session has ended. Sign in again.', 401],
  NOT_ADMIN: ['This account is not a Slashie admin.', 403],
  LLM_KEY_NOT_FOUND: ['This key no longer exists. Pick another one.', 404],
  LLM_KEY_UNREADABLE: [
    'The API can no longer read this key. Replace it under Provider keys.',
    409,
  ],
}

/**
 * Reads a provider key back from the API for one request. The API checks two
 * things: that `token` belongs to an admin, and that this server is asking and
 * not a browser holding the same sign-in. So it is also the admin check for
 * whatever comes after it. The key is never logged, stored or sent on.
 */
export async function openLlmKey(
  id: string,
  token: string,
): Promise<{ key: string; provider: LlmProvider }> {
  const secret = process.env[SECRET_SETTING]?.trim()
  if (!secret) throw new AgentError(NOT_SET_UP, 503)
  try {
    const { adminOpenLlmKey } = await serverGraphql<AdminOpenLlmKeyMutation>(
      AdminOpenLlmKey,
      { id },
      token,
      { [SECRET_HEADER]: secret },
    )
    return { key: adminOpenLlmKey.key, provider: adminOpenLlmKey.llmKey.provider }
  } catch (error) {
    const code = error instanceof Error ? error.message : ''
    const [message, status] = REASONS[code] ?? [
      'The key could not be opened. Try again in a minute.',
      502,
    ]
    throw new AgentError(message, status)
  }
}
