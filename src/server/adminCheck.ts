import 'server-only'

import { AdminCheck } from '@/graphql/operations'
import { getServerAuthToken } from '@/server/auth'
import { serverGraphql } from '@/server/graphql'
import { aiKeyCheckFromError } from '@/server/mcp/keyCheck'

/** The API said no, or did not answer. `status` is what a route answers. */
export class AdminRefused extends Error {
  constructor(
    readonly status: 401 | 403 | 503,
    message: string,
  ) {
    super(message)
  }
}

declare const checked: unique symbol
/** The API said that this sign-in is an admin's. Only `assertAdmin` gives one. */
export type CheckedAdmin = { readonly [checked]: true }

/**
 * Asks the API whether a sign-in (or an AI key) is an admin's. What this
 * server fetches by itself, such as the PostHog numbers, has no other check
 * (BE-175): the cookie proves nothing, because anyone can write one. No
 * answer counts as no.
 */
export async function assertAdmin(token: string | null): Promise<CheckedAdmin> {
  if (!token) throw signedOut()
  try {
    await serverGraphql(AdminCheck, undefined, token)
  } catch (error) {
    if (aiKeyCheckFromError(error) === 'unavailable') {
      throw new AdminRefused(503, 'The Slashie API did not answer. Try again.')
    }
    throw error instanceof Error && error.message.trim() === 'UNAUTHENTICATED'
      ? signedOut()
      : new AdminRefused(403, 'Only an admin can see it.')
  }
  return {} as CheckedAdmin
}

function signedOut() {
  return new AdminRefused(401, 'Sign in again to see it.')
}

/** What a route answers from something only an admin may read: it, or why not. */
export async function answerAdmin(
  read: (token: string | null) => Promise<unknown>,
): Promise<Response> {
  const json = (body: unknown, status: number) =>
    Response.json(body, { status, headers: { 'cache-control': 'no-store' } })
  try {
    return json(await read(await getServerAuthToken()), 200)
  } catch (error) {
    if (!(error instanceof AdminRefused)) throw error
    return json({ error: error.message }, error.status)
  }
}
