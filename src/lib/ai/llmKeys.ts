import type { LlmKeyFieldsFragment } from '@codegen/schema'

import { formatWhen } from '@/lib/dossier'
import { graphqlErrorMessage } from '@/lib/graphqlErrors'

import { PROVIDER_LABELS } from './providers'

/** The admins' own keys for AI providers (BE-174). The API never sends the key itself. */
export type LlmKey = LlmKeyFieldsFragment

export const LLM_KEY_LABEL_MAX = 60

/** Said wherever a key is added or a chat starts, because it is about people's data. */
export const PROVIDER_SEES =
  'What the agent looks up goes to the provider of the key you pick, people’s names, emails and phone numbers included.'

export function llmKeyName(key: Pick<LlmKey, 'label' | 'provider' | 'last4'>): string {
  return `${key.label}, ${PROVIDER_LABELS[key.provider]}, …${key.last4}`
}

/** "Added …", "Key replaced …", "Last used …": the small print under a key. */
export function llmKeyFacts(key: LlmKey): string[] {
  return [
    `Added ${formatWhen(key.createdAt)} by ${key.addedBy}`,
    ...(key.replacedAt ? [`Key replaced ${formatWhen(key.replacedAt)}`] : []),
    key.lastUsedAt ? `Last used ${formatWhen(key.lastUsedAt)}` : 'Never used',
  ]
}

export function deleteLlmKeyQuestion(key: LlmKey): string {
  return `Delete "${key.label}" (…${key.last4})? The agent can no longer use it, for any admin. It still works at the provider, so delete it at ${PROVIDER_LABELS[key.provider]} too if it should stop for good.`
}

const LLM_KEY_ERRORS: Record<string, string> = {
  LLM_KEY_LABEL_REQUIRED: 'Give the key a label.',
  LLM_KEY_LABEL_TOO_LONG: `Keep the label to ${LLM_KEY_LABEL_MAX} characters or fewer.`,
  LLM_KEY_INVALID: 'That does not look like a key. Copy the whole key, with no spaces.',
  LLM_KEY_MODEL_INVALID: 'That does not look like a model’s id. It has no spaces.',
  LLM_KEY_NOT_FOUND: 'That key no longer exists. Reload the page.',
  LLM_KEY_STORAGE_UNAVAILABLE:
    'The API cannot store keys yet. It needs its WORKER_SECRETS_ENCRYPTION_KEY setting.',
  AI_KEY_CANNOT_MANAGE_KEYS: 'An AI key cannot read or change provider keys.',
  UNAUTHENTICATED: 'Your session has ended. Sign in again.',
  NOT_ADMIN: 'This account is not a Slashie admin.',
}

export function llmKeyErrorMessage(error: unknown): string {
  const message = graphqlErrorMessage(error)
  return LLM_KEY_ERRORS[message] ?? message
}
