import { describe, expect, it } from 'vitest'

import {
  AI_KEY_NAME_MAX,
  aiKeyEnding,
  aiKeyErrorMessage,
  aiKeyLastUsedLabel,
  aiKeyMadeLabel,
  aiKeyNameError,
  aiKeyRevokedLine,
  isAiKeyRevoked,
  makeKeyQuestion,
  revokeKeyQuestion,
  workingKeysLine,
} from './aiKeys'

describe('aiKeyNameError', () => {
  it('needs 1 to 60 characters after trimming', () => {
    expect(aiKeyNameError('')).toBe('Give the key a name.')
    expect(aiKeyNameError('   ')).toBe('Give the key a name.')
    expect(aiKeyNameError('Claude desktop')).toBeNull()
    expect(aiKeyNameError('x'.repeat(AI_KEY_NAME_MAX))).toBeNull()
    expect(aiKeyNameError(`  ${'x'.repeat(AI_KEY_NAME_MAX)}  `)).toBeNull()
    expect(aiKeyNameError('x'.repeat(AI_KEY_NAME_MAX + 1))).toBe(
      'Keep the name to 60 characters or fewer.',
    )
  })
})

describe('aiKeyErrorMessage', () => {
  it('puts the API codes in plain words', () => {
    expect(aiKeyErrorMessage(new Error('AI_KEY_ALREADY_REVOKED'))).toBe(
      'That key was already revoked.',
    )
    expect(aiKeyErrorMessage(new Error('AI_KEY_NOT_FOUND'))).toBe(
      'That key no longer exists. Reload the page.',
    )
    expect(aiKeyErrorMessage(new Error('UNAUTHENTICATED'))).toBe(
      'Your session has ended. Sign in again.',
    )
  })

  it('passes on anything else as it is', () => {
    expect(aiKeyErrorMessage(new Error('Failed to fetch'))).toBe('Failed to fetch')
    expect(aiKeyErrorMessage(null)).toBe('Something went wrong')
  })
})

describe('key rows', () => {
  const working = {
    name: 'Claude desktop',
    last4: 'a1B2',
    createdAt: '2026-12-16T10:30:00.000Z',
    lastUsedAt: null,
    revokedAt: null,
    revokedBy: null,
  }
  const revoked = {
    ...working,
    lastUsedAt: '2026-12-16T11:00:00.000Z',
    revokedAt: '2026-12-17T09:00:00.000Z',
    revokedBy: 'ops@slashie.app',
  }

  it('says Never for a key that was not used', () => {
    expect(aiKeyLastUsedLabel(working)).toBe('Never')
    expect(aiKeyLastUsedLabel({})).toBe('Never')
    expect(aiKeyLastUsedLabel(revoked)).toContain('16 Dec 2026')
  })

  it('shows when a key was made', () => {
    expect(aiKeyMadeLabel(working)).toContain('16 Dec 2026')
    expect(aiKeyMadeLabel({ createdAt: 'not a date' })).toBe('Unknown')
  })

  it('marks a revoked key with when and by whom', () => {
    expect(isAiKeyRevoked(working)).toBe(false)
    expect(aiKeyRevokedLine(working)).toBeNull()
    expect(isAiKeyRevoked(revoked)).toBe(true)
    const line = aiKeyRevokedLine(revoked) ?? ''
    expect(line.startsWith('Revoked 17 Dec 2026')).toBe(true)
    expect(line.endsWith('by ops@slashie.app')).toBe(true)
    expect(aiKeyRevokedLine({ revokedAt: revoked.revokedAt })).not.toContain('by')
  })
})

describe('the list', () => {
  it('shows the end of a key', () => {
    expect(aiKeyEnding({ last4: 'cd4c' })).toBe('…cd4c')
  })

  it('counts working keys, not revoked ones', () => {
    const working = { revokedAt: null }
    const revoked = { revokedAt: '2026-12-17T09:00:00.000Z' }
    expect(workingKeysLine([])).toBe('0 keys working.')
    expect(workingKeysLine([working, revoked])).toBe('1 key working.')
    expect(workingKeysLine([working, working, revoked])).toBe('2 keys working.')
  })
})

describe('questions', () => {
  it('warns that a key is shown once and where it must not go', () => {
    const question = makeKeyQuestion('  Claude desktop ')
    expect(question).toContain('"Claude desktop"')
    expect(question).toContain('shown once')
    expect(question).toContain('Never put it in a chat, a document or a repository')
  })

  it('says a revoke is final', () => {
    const question = revokeKeyQuestion({ name: 'Claude desktop', last4: 'a1B2' })
    expect(question).toContain('"Claude desktop" (…a1B2)')
    expect(question).toContain('refused from its next request')
    expect(question).toContain('cannot be turned back on')
  })
})
