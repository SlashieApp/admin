import { CombinedGraphQLErrors } from '@apollo/client/errors'
import { describe, expect, it } from 'vitest'

import {
  AI_KEY_NAME_MAX,
  aiKeyEnding,
  aiKeyErrorMessage,
  aiKeyMadeLine,
  aiKeyNameError,
  aiKeyProblem,
  aiKeyUseLine,
  isAiKeyRevoked,
  lastUsed,
  makeKeyQuestion,
  revokeKeyQuestion,
  workingFirst,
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
      'That key no longer exists.',
    )
    expect(aiKeyErrorMessage(new Error('UNAUTHENTICATED'))).toBe(
      'Your session has ended. Sign in again.',
    )
  })

  it('passes on anything else as it is', () => {
    expect(aiKeyErrorMessage(new Error('Failed to fetch'))).toBe('Failed to fetch')
    expect(aiKeyErrorMessage(null)).toBe('Something went wrong')
  })

  const refusal = (message: string) =>
    new CombinedGraphQLErrors({ errors: [{ message }] })

  it('is said at the name when it is about the name', () => {
    expect(aiKeyProblem(refusal('AI_KEY_NAME_TOO_LONG'))).toEqual({
      text: 'Keep the name to 60 characters or fewer.',
      field: 'name',
    })
    expect(aiKeyProblem(refusal('NOT_ADMIN')).field).toBeNull()
  })

  it('says that a key may be there when the answer got lost', () => {
    const lost = aiKeyProblem(new TypeError('Failed to fetch'))
    expect(lost.text).toContain('may have been made')
    expect(lost.field).toBeNull()
    expect(aiKeyProblem(refusal('NOT_ADMIN')).text).not.toContain('may')
  })
})

describe('key rows', () => {
  const now = new Date(2026, 11, 18, 12).getTime()
  const working = {
    name: 'Claude desktop',
    last4: 'a1B2',
    madeBy: 'dev@slashie.app',
    createdAt: new Date(2026, 11, 16, 10, 30),
    lastUsedAt: null,
    revokedAt: null,
    revokedBy: null,
  }
  const used = { ...working, lastUsedAt: new Date(2026, 11, 18, 9, 12) }
  const revoked = {
    ...used,
    revokedAt: new Date(2026, 11, 18, 11, 5),
    revokedBy: 'ops@slashie.app',
  }

  it('say when a key was made, and by whom', () => {
    expect(aiKeyMadeLine(working, now)).toBe(
      'Made 16 Dec 2026, 10:30 by dev@slashie.app',
    )
  })

  it('say when it was last used, or that it never was', () => {
    expect(aiKeyUseLine(working, now)).toBe('Never used')
    expect(aiKeyUseLine(used, now)).toBe('Last used today, 09:12')
    expect(lastUsed(null)).toBe('never used')
  })

  it('say when and by whom a key was revoked, and still when it was used', () => {
    expect(isAiKeyRevoked(working)).toBe(false)
    expect(isAiKeyRevoked(revoked)).toBe(true)
    expect(aiKeyUseLine(revoked, now)).toBe(
      'Revoked today, 11:05 by ops@slashie.app · last used today, 09:12',
    )
    expect(
      aiKeyUseLine({ ...revoked, revokedBy: null, lastUsedAt: null }, now),
    ).toBe('Revoked today, 11:05 · never used')
  })
})

describe('the list', () => {
  it('has the working keys first, and leaves the order as it is', () => {
    const key = (id: string, revokedAt: string | null) => ({ id, revokedAt })
    const keys = [key('a', '2026'), key('b', null), key('c', '2026'), key('d', null)]
    expect(workingFirst(keys).map(({ id }) => id)).toEqual(['b', 'd', 'a', 'c'])
  })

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
    expect(question).toContain('“Claude desktop”')
    expect(question).toContain('shown once')
    expect(question).toContain('Never put it in a chat, a document or a repository')
  })

  it('says a revoke is final', () => {
    const question = revokeKeyQuestion({ name: 'Claude desktop', last4: 'a1B2' })
    expect(question).toContain('“Claude desktop” (…a1B2)')
    expect(question).toContain('refused from its next request')
    expect(question).toContain('cannot be turned back on')
  })
})
