/**
 * How a key made on the AI keys page starts (BE-165). Only a value shaped
 * like one is ever sent to Apollo to be checked.
 */
export const AI_KEY_PREFIX = 'slashie_ak_'

/** The credential from `Authorization`, or null when the scheme is missing or empty. */
export function bearerToken(header: string | null): string | null {
  if (!header) return null
  const match = /^Bearer\s+(\S+)\s*$/i.exec(header.trim())
  const token = match?.[1] ?? ''
  return token.length > 0 ? token : null
}

/**
 * The AI key a request sent, or null. The key is read from the
 * `Authorization` header only, never from the address or the body.
 */
export function presentedAiKey(header: string | null): string | null {
  const token = bearerToken(header)
  if (!token || !token.startsWith(AI_KEY_PREFIX)) return null
  return token.length > AI_KEY_PREFIX.length ? token : null
}
