import { LlmProvider } from '@codegen/schema'
import { CombinedGraphQLErrors } from '@apollo/client/errors'
import { describe, expect, it } from 'vitest'

import {
  deleteLlmKeyQuestion,
  llmKeyAddedLine,
  llmKeyErrorMessage,
  llmKeyGap,
  llmKeyName,
  llmKeyProblem,
  llmKeyUseLine,
  newLlmKeyProblem,
  type LlmKey,
} from './llmKeys'

const KEY: LlmKey = {
  id: 'k1',
  provider: LlmProvider.Openai,
  label: 'Team key',
  last4: '7iig',
  defaultModel: null,
  isDefault: false,
  addedBy: 'ops@slashie.app',
  createdAt: new Date(2026, 11, 22, 10, 30),
  replacedAt: null,
  lastUsedAt: null,
}

const NOW = new Date(2026, 11, 24, 12).getTime()

describe('words for a provider key', () => {
  it('names it by its label, its provider and its end', () => {
    expect(llmKeyName(KEY)).toBe('Team key, OpenAI (GPT), …7iig')
  })

  it('says who added it and when, and when it was replaced', () => {
    const added = 'OpenAI (GPT) · added 22 Dec 2026, 10:30 by ops@slashie.app'
    expect(llmKeyAddedLine(KEY, NOW)).toBe(added)
    expect(
      llmKeyAddedLine({ ...KEY, replacedAt: new Date(2026, 11, 24, 8, 15) }, NOW),
    ).toBe(`${added} · key replaced today, 08:15`)
  })

  it('says its default model and when it was last used', () => {
    expect(llmKeyUseLine(KEY, NOW)).toBe('No default model yet · never used')
    expect(
      llmKeyUseLine(
        {
          ...KEY,
          defaultModel: 'made-up-model',
          lastUsedAt: new Date(2026, 11, 23, 9),
        },
        NOW,
      ),
    ).toBe('made-up-model · last used 23 Dec 2026, 09:00')
  })

  it('asks before a key goes, and says the provider still has it', () => {
    expect(deleteLlmKeyQuestion(KEY, 1)).toContain('Team key')
    expect(deleteLlmKeyQuestion(KEY, 1)).toContain('OpenAI (GPT)')
    expect(deleteLlmKeyQuestion(KEY, 1)).toMatch(/still works at the provider/)
  })

  it('says that another becomes the default, when there is another', () => {
    const main = { ...KEY, isDefault: true }
    expect(deleteLlmKeyQuestion(main, 2)).toContain('becomes the default')
    expect(deleteLlmKeyQuestion(main, 0)).not.toContain('default')
    expect(deleteLlmKeyQuestion(KEY, 2)).not.toContain('default')
  })

  it.each([
    ['LLM_KEY_INVALID', 'does not look like a key'],
    ['LLM_KEY_LABEL_REQUIRED', 'label'],
    ['LLM_KEY_LABEL_TOO_LONG', '60'],
    ['LLM_KEY_MODEL_INVALID', 'model'],
    ['LLM_KEY_NOT_FOUND', 'no longer exists'],
    ['LLM_KEY_STORAGE_UNAVAILABLE', 'WORKER_SECRETS_ENCRYPTION_KEY'],
    ['UNAUTHENTICATED', 'Sign in again'],
  ])('puts %s in plain words', (code, words) => {
    const message = llmKeyErrorMessage(new Error(code))
    expect(message).toContain(words)
    expect(message).not.toBe(code)
  })
})

describe('what is wrong in a form', () => {
  it.each([
    ['LLM_KEY_LABEL_TOO_LONG', 'label'],
    ['LLM_KEY_INVALID', 'key'],
    ['LLM_KEY_MODEL_INVALID', 'model'],
    ['LLM_KEY_STORAGE_UNAVAILABLE', null],
  ])('says %s at its field', (code, field) => {
    expect(llmKeyProblem(new Error(code)).field).toBe(field)
  })

  it('says that a new key may be there when the answer got lost', () => {
    const refusal = new CombinedGraphQLErrors({
      errors: [{ message: 'LLM_KEY_INVALID' }],
    })
    expect(newLlmKeyProblem(refusal).field).toBe('key')
    expect(newLlmKeyProblem(new TypeError('Failed to fetch')).text).toContain(
      'may have been added',
    )
  })

  it('asks for the first field that is empty, of those it has', () => {
    expect(llmKeyGap({ label: ' ', key: '' })?.field).toBe('label')
    expect(llmKeyGap({ label: 'Team key', key: ' ' })?.field).toBe('key')
    expect(llmKeyGap({ label: 'Team key', key: 'made-up' })).toBeNull()
    expect(llmKeyGap({ label: 'Team key' })).toBeNull()
  })
})
