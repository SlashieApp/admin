import { graphqlErrorMessage } from '@/lib/graphqlErrors'

/** What the API answers to someone it does not let in, or no longer. */
const SESSION_OVER = new Set([
  'UNAUTHENTICATED',
  'USER_NOT_FOUND',
  'ACCOUNT_DISABLED',
  'ACCOUNT_DELETION_SCHEDULED',
  'ACCOUNT_DELETED',
])

/**
 * Whether the API said that nobody is signed in. Any other fault, such as no
 * connection for a moment or an API that restarts, says nothing about that.
 */
export function isSessionOver(error: unknown): boolean {
  return SESSION_OVER.has(graphqlErrorMessage(error))
}

/**
 * The open page as a link, with its filters. It has one slash at its start: with
 * two of them it would be a link to another site.
 */
export function pageAddress(page: { pathname: string; search: string }): string {
  return `/${page.pathname.replace(/^\/+/, '')}${page.search}`
}
