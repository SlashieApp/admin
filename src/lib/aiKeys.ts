import { CombinedGraphQLErrors } from '@apollo/client/errors'

import { countWords, recentWhen } from '@/lib/dossier'
import { graphqlErrorMessage } from '@/lib/graphqlErrors'
import type { FormProblem } from '@/lib/useFormValues'

/**
 * Keys for assistants outside this panel (FE-658): wording and small rules, kept
 * apart from the screen.
 */

export const AI_KEY_NAME_MAX = 60

/** Where an assistant sends MCP requests. */
export const AI_KEY_MCP_URL = 'https://api.slashie.app/mcp'

/** The host a Claude Code cloud environment saves the key for. */
export const AI_KEY_MCP_HOST = 'api.slashie.app'

/** The header a key goes in. Never the address or a query string. */
export const AI_KEY_HEADER = 'Authorization'

/** How the header's value reads. */
export const AI_KEY_HEADER_VALUE = 'Bearer <key>'

/** What the admin MCP's tools cover, as the panel has it. */
export const AI_KEY_CAN_DO = [
  'Read the dashboard, tasks (with their quotes and bookings), users and workers, reports and feedback.',
  'Edit a task or a user, suspend or unsuspend a task, and disable or re-enable a user.',
  'Give or end Slashie Pro, record the result of a right to work check, set the status of a report or a feedback item, and send an announcement.',
  'Search and read the wiki and the marketing plan. It cannot change them.',
] as const

export const AI_KEY_CANNOT_DO =
  'Nothing else: no deleting a user, task, report or feedback item, no quote or booking edits, no Stripe changes, and no AI keys.'

export type AiKeyRow = {
  id: string
  name: string
  last4: string
  madeBy: string
  createdAt: unknown
  lastUsedAt?: unknown
  revokedAt?: unknown
  revokedBy?: string | null
}

/** What is wrong with a key name, or null when it can be used. */
export function aiKeyNameError(name: string): string | null {
  const trimmed = name.trim()
  if (!trimmed) return 'Give the key a name.'
  if (trimmed.length > AI_KEY_NAME_MAX) {
    return `Keep the name to ${AI_KEY_NAME_MAX} characters or fewer.`
  }
  return null
}

const AI_KEY_ERRORS: Record<string, string> = {
  AI_KEY_NAME_REQUIRED: 'Give the key a name.',
  AI_KEY_NAME_TOO_LONG: `Keep the name to ${AI_KEY_NAME_MAX} characters or fewer.`,
  AI_KEY_NOT_FOUND: 'That key no longer exists.',
  AI_KEY_ALREADY_REVOKED: 'That key was already revoked.',
  AI_KEY_CANNOT_MANAGE_KEYS: 'An AI key cannot make, list or revoke keys.',
  UNAUTHENTICATED: 'Your session has ended. Sign in again.',
  NOT_ADMIN: 'This account is not a Slashie admin.',
}

export function aiKeyErrorMessage(error: unknown): string {
  const message = graphqlErrorMessage(error)
  return AI_KEY_ERRORS[message] ?? message
}

/** Why a key was not made, and the field it is about. */
export function aiKeyProblem(error: unknown): FormProblem {
  // The API did not say no, and the key itself was only in the lost answer.
  if (!CombinedGraphQLErrors.is(error)) {
    return {
      text: 'Something went wrong on the way, so the key may have been made. If it is in the list, revoke it and make another.',
      field: null,
    }
  }
  const isName = graphqlErrorMessage(error).startsWith('AI_KEY_NAME_')
  return { text: aiKeyErrorMessage(error), field: isName ? 'name' : null }
}

export function isAiKeyRevoked(key: Pick<AiKeyRow, 'revokedAt'>): boolean {
  return key.revokedAt != null && key.revokedAt !== ''
}

/** The keys that work, and under them the ones that no longer do. */
export function workingFirst<T extends Pick<AiKeyRow, 'revokedAt'>>(
  keys: readonly T[],
): T[] {
  return [...keys].sort(
    (a, b) => Number(isAiKeyRevoked(a)) - Number(isAiKeyRevoked(b)),
  )
}

/** "Made 16 Dec 2026, 10:02 by ops@slashie.app". */
export function aiKeyMadeLine(
  key: Pick<AiKeyRow, 'createdAt' | 'madeBy'>,
  now?: number,
): string {
  return `Made ${recentWhen(key.createdAt, now)} by ${key.madeBy}`
}

/** "last used today, 09:12", for a key of either kind. */
export function lastUsed(value: unknown, now?: number): string {
  return value ? `last used ${recentWhen(value, now)}` : 'never used'
}

/**
 * "Last used today, 09:12". For a revoked key first when that was, and by whom.
 * When it was last used still matters then: someone else may have had it.
 */
export function aiKeyUseLine(
  key: Pick<AiKeyRow, 'lastUsedAt' | 'revokedAt' | 'revokedBy'>,
  now?: number,
): string {
  const used = lastUsed(key.lastUsedAt, now)
  if (!isAiKeyRevoked(key)) return used[0].toUpperCase() + used.slice(1)
  const who = key.revokedBy?.trim()
  const revoked = `Revoked ${recentWhen(key.revokedAt, now)}`
  return `${revoked}${who ? ` by ${who}` : ''} · ${used}`
}

/** "…7iig": the end of a key, to tell keys apart. */
export function aiKeyEnding(key: Pick<AiKeyRow, 'last4'>): string {
  return `…${key.last4}`
}

/** "3 keys working." under the list. Revoked keys are not counted. */
export function workingKeysLine(
  keys: readonly Pick<AiKeyRow, 'revokedAt'>[],
): string {
  const working = keys.filter((key) => !isAiKeyRevoked(key)).length
  return `${countWords(working, 'key')} working.`
}

/** Asked before a key is made. */
export function makeKeyQuestion(name: string): string {
  return `Make a key called “${name.trim()}”? The key is shown once. Copy it straight into the assistant’s settings. Never put it in a chat, a document or a repository.`
}

/** Asked before a key is revoked. */
export function revokeKeyQuestion(key: Pick<AiKeyRow, 'name' | 'last4'>): string {
  return `Revoke “${key.name}” (${aiKeyEnding(key)})? The assistant is refused from its next request. A revoked key cannot be turned back on.`
}
