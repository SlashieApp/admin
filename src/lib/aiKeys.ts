import { graphqlErrorMessage } from '@/lib/graphqlErrors'

/** AI keys page (FE-658): wording and small rules, kept apart from the screen. */

export const AI_KEY_NAME_MAX = 60

/** Where an assistant sends MCP requests. */
export const AI_KEY_MCP_URL = 'https://admin.slashie.app/api/mcp'

/** The header a key goes in. Never the address or a query string. */
export const AI_KEY_HEADER = 'Authorization: Bearer <key>'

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
  AI_KEY_NOT_FOUND: 'That key no longer exists. Reload the page.',
  AI_KEY_ALREADY_REVOKED: 'That key was already revoked.',
  AI_KEY_CANNOT_MANAGE_KEYS: 'An AI key cannot make, list or revoke keys.',
  UNAUTHENTICATED: 'Your session has ended. Sign in again.',
  NOT_ADMIN: 'This account is not a Slashie admin.',
}

export function aiKeyErrorMessage(error: unknown): string {
  const message = graphqlErrorMessage(error)
  return AI_KEY_ERRORS[message] ?? message
}

function formatDateTime(value: unknown): string | null {
  if (value == null || value === '') return null
  const date = new Date(String(value))
  if (Number.isNaN(date.getTime())) return null
  return date.toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function aiKeyMadeLabel(key: Pick<AiKeyRow, 'createdAt'>): string {
  return formatDateTime(key.createdAt) ?? 'Unknown'
}

export function aiKeyLastUsedLabel(key: Pick<AiKeyRow, 'lastUsedAt'>): string {
  return formatDateTime(key.lastUsedAt) ?? 'Never'
}

export function isAiKeyRevoked(key: Pick<AiKeyRow, 'revokedAt'>): boolean {
  return key.revokedAt != null && key.revokedAt !== ''
}

/** "Revoked 16 Dec 2026, 10:30 by ops@slashie.app", or null for a working key. */
export function aiKeyRevokedLine(
  key: Pick<AiKeyRow, 'revokedAt' | 'revokedBy'>,
): string | null {
  if (!isAiKeyRevoked(key)) return null
  const when = formatDateTime(key.revokedAt)
  const who = key.revokedBy?.trim()
  return ['Revoked', when, who ? `by ${who}` : null].filter(Boolean).join(' ')
}

/** Asked before a key is made. */
export function makeKeyQuestion(name: string): string {
  return `Make a key called "${name.trim()}"? The key is shown once. Copy it straight into the assistant's settings. Never put it in a chat, a document or a repository.`
}

/** Asked before a key is revoked. */
export function revokeKeyQuestion(key: Pick<AiKeyRow, 'name' | 'last4'>): string {
  return `Revoke "${key.name}" (ends ${key.last4})? The assistant is refused from its next request. A revoked key cannot be turned back on.`
}
