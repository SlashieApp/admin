import { LlmProvider } from '@codegen/schema'
import { describe, expect, it, vi } from 'vitest'

import { activeKey, activeModel, createAgentSession } from './agentSession'
import type { ChatRequest, ModelChoice } from './chat'
import type { LlmKey } from './llmKeys'

function key(id: string, more: Partial<LlmKey> = {}): LlmKey {
  return {
    id,
    provider: LlmProvider.Openai,
    label: id,
    last4: '0000',
    defaultModel: null,
    isDefault: false,
    addedBy: 'ops@slashie.app',
    createdAt: '2026-12-22T10:00:00Z',
    replacedAt: null,
    lastUsedAt: null,
    ...more,
  }
}

const QUESTION = { label: 'Analyse Wren’s worker application', text: 'Review u1.' }

function setUp(keys: LlmKey[]) {
  const asked: ChatRequest[] = []
  let list = keys
  const needs = {
    loadKeys: vi.fn(async () => list),
    loadModels: vi.fn(async (): Promise<ModelChoice[]> => [{ id: 'm1', label: 'M1' }]),
    ask: vi.fn(async (request: ChatRequest) => {
      asked.push(request)
      return {
        message: {
          role: 'assistant' as const,
          provider: LlmProvider.Openai,
          raw: [],
          text: 'Done.',
          calls: [],
        },
        results: [],
        waiting: [],
        stop: 'done' as const,
      }
    }),
    makeChange: vi.fn(),
    context: () => 'Today is Tuesday.',
    changed: vi.fn(),
  }
  const session = createAgentSession(needs)
  return { asked, needs, session, setKeys: (next: LlmKey[]) => (list = next) }
}

describe('which key and model the agent uses', () => {
  it('starts with the default key and its default model', async () => {
    const { session } = setUp([key('a'), key('b', { isDefault: true, defaultModel: 'm9' })])
    await session.loadKeys()
    expect(activeKey(session.state())?.id).toBe('b')
    expect(activeModel(session.state())).toBe('m9')
  })

  it('switches key, and remembers the model picked for each', async () => {
    const { session } = setUp([key('a', { isDefault: true, defaultModel: 'm1' }), key('b')])
    await session.loadKeys()
    session.pickKey('b')
    expect(activeModel(session.state())).toBe('')
    session.pickModel('m2')
    session.pickKey('a')
    expect(activeModel(session.state())).toBe('m1')
    session.pickKey('b')
    expect(activeModel(session.state())).toBe('m2')
  })

  it('falls back to the default when the picked key was deleted', async () => {
    const { session, setKeys } = setUp([key('a', { isDefault: true }), key('b')])
    await session.loadKeys()
    session.pickKey('b')
    setKeys([key('a', { isDefault: true })])
    await session.loadKeys()
    expect(activeKey(session.state())?.id).toBe('a')
  })

  it('lists a key’s models once, and again after a failure', async () => {
    const { needs, session } = setUp([key('a', { isDefault: true })])
    needs.loadModels.mockRejectedValueOnce(new Error('OpenAI (GPT) did not accept this key.'))
    await session.loadKeys()
    await session.loadModels()
    expect(session.state().models.a).toEqual({
      state: 'failed',
      error: 'OpenAI (GPT) did not accept this key.',
    })
    await session.loadModels()
    expect(session.state().models.a).toEqual({
      state: 'ready',
      choices: [{ id: 'm1', label: 'M1' }],
    })
    await session.loadModels()
    expect(needs.loadModels).toHaveBeenCalledTimes(2)
  })

  it('lists the models of any key, and forgets them when that key is replaced', async () => {
    const { needs, session } = setUp([key('a', { isDefault: true }), key('b')])
    await session.loadKeys()
    await session.loadModels('b')
    expect(needs.loadModels).toHaveBeenCalledWith('b')
    expect(session.state().models.b?.state).toBe('ready')
    session.forgetModels('b')
    expect(session.state().models.b).toBeUndefined()
  })

  it('says when the keys cannot be read', async () => {
    const { needs, session } = setUp([])
    needs.loadKeys.mockRejectedValueOnce(new Error('UNAUTHENTICATED'))
    await session.loadKeys()
    expect(session.state()).toMatchObject({
      keys: null,
      keysError: 'Your session has ended. Sign in again.',
    })
  })
})

describe('asking', () => {
  it('sends the admin’s words with the date and the page', async () => {
    const { asked, session } = setUp([key('a', { isDefault: true, defaultModel: 'm1' })])
    await session.loadKeys()
    await session.ask('  How many open tasks?  ')
    expect(asked).toEqual([
      {
        keyId: 'a',
        model: 'm1',
        messages: [
          { role: 'user', text: 'How many open tasks?', context: 'Today is Tuesday.' },
        ],
      },
    ])
  })

  it('keeps a half-written message until it is sent', async () => {
    const { session } = setUp([key('a', { isDefault: true, defaultModel: 'm1' })])
    await session.loadKeys()
    session.setDraft('Half a')
    session.close()
    expect(session.state().draft).toBe('Half a')
    await session.ask('Half a message')
    expect(session.state().draft).toBe('')
  })

  it('does nothing without words, a key or a model', async () => {
    const { asked, session } = setUp([key('a', { isDefault: true })])
    await session.ask('Hi')
    await session.loadKeys()
    await session.ask('Hi')
    session.pickModel('m1')
    await session.ask('   ')
    expect(asked).toEqual([])
  })
})

describe('a question from a button', () => {
  it('opens the agent and runs at once when a model is known', async () => {
    const { asked, session } = setUp([key('a', { isDefault: true, defaultModel: 'm1' })])
    await session.analyse(QUESTION)
    expect(session.state()).toMatchObject({ open: true, queued: null })
    expect(asked[0]?.messages).toEqual([
      { role: 'user', text: 'Review u1.', label: QUESTION.label, context: 'Today is Tuesday.' },
    ])
  })

  it('starts a new chat, so two people are never mixed up', async () => {
    const { asked, session } = setUp([key('a', { isDefault: true, defaultModel: 'm1' })])
    await session.loadKeys()
    await session.ask('Something else')
    await session.analyse(QUESTION)
    expect(asked[1]?.messages).toHaveLength(1)
  })

  it('waits for a model when none is known, and starts when told to', async () => {
    const { asked, session } = setUp([key('a', { isDefault: true })])
    await session.analyse(QUESTION)
    expect(session.state()).toMatchObject({ open: true, queued: QUESTION })
    session.pickModel('m1')
    expect(asked).toEqual([])
    await session.startQueued()
    expect(asked).toHaveLength(1)
    expect(session.state().queued).toBeNull()
  })

  it('waits when there is no key yet', async () => {
    const { asked, session } = setUp([])
    await session.analyse(QUESTION)
    expect(session.state()).toMatchObject({ open: true, queued: QUESTION, keys: [] })
    expect(asked).toEqual([])
  })

  it('is dropped by a new chat and by another message', async () => {
    const { session } = setUp([key('a', { isDefault: true })])
    await session.analyse(QUESTION)
    session.newChat()
    expect(session.state().queued).toBeNull()
    await session.analyse(QUESTION)
    session.pickModel('m1')
    await session.ask('Something else')
    expect(session.state().queued).toBeNull()
  })
})
