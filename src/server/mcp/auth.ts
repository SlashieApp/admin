import { createHash, timingSafeEqual } from 'node:crypto'

/** Shared secret the assistant sends as `Authorization: Bearer`. */
export const MCP_TOKEN_ENV = 'ADMIN_MCP_TOKEN'

/**
 * Marketplace admin JWT forwarded to Apollo. Not the MCP bearer.
 * Apollo `@admin` accepts this and nothing else (no machine credential).
 */
export const GRAPHQL_TOKEN_ENV = 'ADMIN_GRAPHQL_TOKEN'

export const GRAPHQL_TOKEN_UNSET =
  'ADMIN_GRAPHQL_TOKEN is unset. Apollo still requires an admin session JWT (the same Authorization bearer the panel sends after Google sign-in). There is no machine admin credential to call instead.'

export function configuredMcpToken(): string | null {
  const token = process.env[MCP_TOKEN_ENV]?.trim() ?? ''
  return token.length > 0 ? token : null
}

/** Raw JWT, with one leading `Bearer ` stripped so a pasted header still works. */
export function adminGraphqlToken(): string {
  let token = process.env[GRAPHQL_TOKEN_ENV]?.trim() ?? ''
  const bearer = /^Bearer\s+(\S+)$/i.exec(token)
  if (bearer?.[1]) token = bearer[1]
  if (!token) throw new Error(GRAPHQL_TOKEN_UNSET)
  return token
}

/** The credential from `Authorization`, or null when the scheme is missing or empty. */
export function bearerToken(header: string | null): string | null {
  if (!header) return null
  const match = /^Bearer\s+(\S+)\s*$/i.exec(header.trim())
  const token = match?.[1] ?? ''
  return token.length > 0 ? token : null
}

/** SHA-256 then a fixed-length compare, so unequal lengths do not throw or shortcut. */
export function tokenEquals(presented: string, expected: string): boolean {
  const left = createHash('sha256').update(presented).digest()
  const right = createHash('sha256').update(expected).digest()
  return timingSafeEqual(left, right)
}
