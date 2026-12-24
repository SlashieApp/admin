import {
  AdminAiKeys,
  AdminCreateAiKey,
  AdminRevokeAiKey,
} from '@/graphql/operations'
import { aiKeyErrorMessage } from '@/lib/aiKeys'
import { apolloClient } from '@/lib/apollo'
import type {
  AdminAiKeysQuery,
  AdminCreateAiKeyMutation,
  AdminRevokeAiKeyMutation,
} from '@codegen/schema'

export type AiKey = AdminAiKeysQuery['adminAiKeys'][number]

// `no-cache` throughout: the list is always read fresh, and a new key is never
// written to the Apollo cache.

/** Every key, newest first, revoked ones included. */
export async function fetchAiKeys(): Promise<AiKey[]> {
  try {
    const { data } = await apolloClient.query<AdminAiKeysQuery>({
      query: AdminAiKeys,
      fetchPolicy: 'no-cache',
    })
    return data?.adminAiKeys ?? []
  } catch (error) {
    throw new Error(aiKeyErrorMessage(error))
  }
}

/** `key` is the key itself. It is in this answer and nowhere else. */
export async function makeAiKey(
  name: string,
): Promise<{ key: string; aiKey: AiKey }> {
  const { data } = await apolloClient.mutate<AdminCreateAiKeyMutation>({
    mutation: AdminCreateAiKey,
    variables: { name },
    fetchPolicy: 'no-cache',
  })
  if (!data) throw new Error('adminCreateAiKey returned nothing')
  return data.adminCreateAiKey
}

export async function revokeAiKey(id: string): Promise<AiKey> {
  const { data } = await apolloClient.mutate<AdminRevokeAiKeyMutation>({
    mutation: AdminRevokeAiKey,
    variables: { id },
    fetchPolicy: 'no-cache',
  })
  if (!data) throw new Error('adminRevokeAiKey returned nothing')
  return data.adminRevokeAiKey
}
