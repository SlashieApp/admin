import { LlmProvider } from '@codegen/schema'
import { describe, expect, it } from 'vitest'

import {
  deleteLlmKeyQuestion,
  llmKeyErrorMessage,
  llmKeyFacts,
  llmKeyName,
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
  createdAt: '2026-12-22T10:30:00Z',
  replacedAt: null,
  lastUsedAt: null,
}

describe('words for a provider key', () => {
  it('names it by its label, its provider and its end', () => {
    expect(llmKeyName(KEY)).toBe('Team key, OpenAI (GPT), …7iig')
  })

  it('says who added it and when, and that it was never used', () => {
    expect(llmKeyFacts(KEY)).toEqual([
      expect.stringMatching(/^Added 22 Dec 2026, \d\d:30 by ops@slashie\.app$/),
      'Never used',
    ])
  })

  it('says when it was replaced and last used', () => {
    const facts = llmKeyFacts({
      ...KEY,
      replacedAt: '2026-12-23T09:00:00Z',
      lastUsedAt: '2026-12-24T09:00:00Z',
    })
    expect(facts[1]).toMatch(/^Key replaced 23 Dec 2026/)
    expect(facts[2]).toMatch(/^Last used 24 Dec 2026/)
  })

  it('asks before a key goes, and says the provider still has it', () => {
    expect(deleteLlmKeyQuestion(KEY)).toContain('Team key')
    expect(deleteLlmKeyQuestion(KEY)).toContain('OpenAI (GPT)')
    expect(deleteLlmKeyQuestion(KEY)).toMatch(/still works at the provider/)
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
