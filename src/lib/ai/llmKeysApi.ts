import type {
  AdminAddLlmKeyInput,
  AdminAddLlmKeyMutation,
  AdminLlmKeysQuery,
  AdminUpdateLlmKeyInput,
} from '@codegen/schema'

import {
  AdminAddLlmKey,
  AdminDeleteLlmKey,
  AdminLlmKeys,
  AdminReplaceLlmKey,
  AdminUpdateLlmKey,
} from '@/graphql/operations'
import { apolloClient } from '@/lib/apollo'

import type { LlmKey } from './llmKeys'

// `no-cache` throughout: the list is always read fresh, and nothing about a
// key is written to the Apollo cache.
const FRESH = { fetchPolicy: 'no-cache' } as const

export async function fetchLlmKeys(): Promise<LlmKey[]> {
  const result = await apolloClient.query<AdminLlmKeysQuery>({
    query: AdminLlmKeys,
    ...FRESH,
  })
  return result.data?.adminLlmKeys ?? []
}

/** Gives the new key's id. */
export async function addLlmKey(input: AdminAddLlmKeyInput): Promise<string> {
  const { data } = await apolloClient.mutate<AdminAddLlmKeyMutation>({
    mutation: AdminAddLlmKey,
    variables: { input },
    ...FRESH,
  })
  if (!data) throw new Error('The API did not send the key back.')
  return data.adminAddLlmKey.id
}

export async function updateLlmKey(
  id: string,
  input: AdminUpdateLlmKeyInput,
): Promise<void> {
  await apolloClient.mutate({
    mutation: AdminUpdateLlmKey,
    variables: { id, input },
    ...FRESH,
  })
}

export async function replaceLlmKey(id: string, key: string): Promise<void> {
  await apolloClient.mutate({
    mutation: AdminReplaceLlmKey,
    variables: { id, key },
    ...FRESH,
  })
}

export async function deleteLlmKey(id: string): Promise<void> {
  await apolloClient.mutate({ mutation: AdminDeleteLlmKey, variables: { id }, ...FRESH })
}
