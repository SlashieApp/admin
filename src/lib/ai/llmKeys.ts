import type { LlmKeyFieldsFragment } from '@codegen/schema'

import { CombinedGraphQLErrors } from '@apollo/client/errors'

import { lastUsed } from '@/lib/aiKeys'
import { recentWhen } from '@/lib/dossier'
import { graphqlErrorMessage } from '@/lib/graphqlErrors'
import type { FormProblem } from '@/lib/useFormValues'

import { PROVIDER_LABELS } from './providers'

/** Slashie's own keys for AI providers (BE-174). The API never sends the key itself. */
export type LlmKey = LlmKeyFieldsFragment

export const LLM_KEY_LABEL_MAX = 60

/** Said wherever a key is added or a chat starts, because it is about people's data. */
export const PROVIDER_SEES =
  'What Ask AI looks up goes to the provider of the key you pick, people’s names, emails and phone numbers included.'

export function llmKeyName(key: Pick<LlmKey, 'label' | 'provider' | 'last4'>): string {
  return `${key.label}, ${PROVIDER_LABELS[key.provider]}, …${key.last4}`
}

/** "OpenAI (GPT) · added 22 Dec 2026, 11:05 by ops@slashie.app · key replaced today, 08:15" */
export function llmKeyAddedLine(key: LlmKey, now?: number): string {
  return [
    PROVIDER_LABELS[key.provider],
    `added ${recentWhen(key.createdAt, now)} by ${key.addedBy}`,
    key.replacedAt && `key replaced ${recentWhen(key.replacedAt, now)}`,
  ]
    .filter(Boolean)
    .join(' · ')
}

/** "gpt-5 · last used today, 08:50" */
export function llmKeyUseLine(key: LlmKey, now?: number): string {
  const model = key.defaultModel ?? 'No default model yet'
  return `${model} · ${lastUsed(key.lastUsedAt, now)}`
}

/** `others`: how many keys are left then. The newest of them takes over. */
export function deleteLlmKeyQuestion(key: LlmKey, others: number): string {
  return [
    `Delete “${key.label}” (…${key.last4})? Ask AI can no longer use it, for any admin.`,
    key.isDefault && others > 0 ? 'The newest of the others becomes the default.' : '',
    `It still works at the provider, so delete it at ${PROVIDER_LABELS[key.provider]} too if it should stop for good.`,
  ]
    .filter(Boolean)
    .join(' ')
}

const LLM_KEY_ERRORS: Record<string, string> = {
  LLM_KEY_LABEL_REQUIRED: 'Give the key a label.',
  LLM_KEY_LABEL_TOO_LONG: `Keep the label to ${LLM_KEY_LABEL_MAX} characters or fewer.`,
  LLM_KEY_INVALID: 'That does not look like a key. Copy the whole key, with no spaces.',
  LLM_KEY_MODEL_INVALID: 'That does not look like a model’s id. It has no spaces.',
  LLM_KEY_NOT_FOUND: 'That key no longer exists.',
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

/** The field that a refusal is about. */
const LLM_KEY_ERROR_FIELDS: Record<string, string> = {
  LLM_KEY_LABEL_REQUIRED: 'label',
  LLM_KEY_LABEL_TOO_LONG: 'label',
  LLM_KEY_INVALID: 'key',
  LLM_KEY_MODEL_INVALID: 'model',
}

/** Why a key was not saved, and the field it is about. */
export function llmKeyProblem(error: unknown): FormProblem {
  return {
    text: llmKeyErrorMessage(error),
    field: LLM_KEY_ERROR_FIELDS[graphqlErrorMessage(error)] ?? null,
  }
}

/** The same for a new key. Without an answer it can be there all the same. */
export function newLlmKeyProblem(error: unknown): FormProblem {
  return CombinedGraphQLErrors.is(error)
    ? llmKeyProblem(error)
    : {
        text: 'Something went wrong on the way, so the key may have been added. Look in the list before you add it again.',
        field: null,
      }
}

/** What has to be filled in first, of the fields that a form has. */
export function llmKeyGap(form: {
  label?: string
  key?: string
}): FormProblem | null {
  if (form.label?.trim() === '') {
    return { text: LLM_KEY_ERRORS.LLM_KEY_LABEL_REQUIRED, field: 'label' }
  }
  if (form.key?.trim() === '') return { text: 'Paste the key.', field: 'key' }
  return null
}
