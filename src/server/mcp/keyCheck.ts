import type { AiKeyCheck } from './types'

/**
 * Apollo's answers that mean "this key is not let in": a wrong or revoked
 * key (`UNAUTHENTICATED`), or a key whose maker is no longer an active
 * admin (`NOT_ADMIN`, or their account is closed).
 */
const REFUSED = new Set([
  'UNAUTHENTICATED',
  'NOT_ADMIN',
  'ACCOUNT_DISABLED',
  'ACCOUNT_DELETION_SCHEDULED',
  'ACCOUNT_DELETED',
])

/**
 * Reads a failed key check. Anything that is not a clear refusal (Apollo
 * down, a timeout, an answer this server does not know) is `unavailable`:
 * the request is still turned away, with a different status.
 */
export function aiKeyCheckFromError(error: unknown): AiKeyCheck {
  const message = error instanceof Error ? error.message.trim() : ''
  return REFUSED.has(message) ? 'refused' : 'unavailable'
}
