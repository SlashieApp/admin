import { LlmProvider } from '@codegen/schema'
import { describe, expect, it, vi } from 'vitest'

import {
  activeKey,
  activeModel,
  createAgentSession,
  offeredNow,
  subjectNow,
} from './agentSession'
import type { ChatReply, ChatRequest, ModelChoice, ToolCall, ToolResult } from './chat'
import type { LlmKey } from './llmKeys'
import { readyQuestion, type AgentSubject } from './subject'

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
const WREN: AgentSubject = { kind: 'worker', id: 'u1', name: 'Wren Example' }
const TASK: AgentSubject = { kind: 'task', id: 't1', name: 'Hang an example door' }

function setUp(keys: LlmKey[]) {
  const asked: ChatRequest[] = []
  let list = keys
  const needs = {
    loadKeys: vi.fn(async () => list),
    loadModels: vi.fn(async (): Promise<ModelChoice[]> => [{ id: 'm1', label: 'M1' }]),
    ask: vi.fn(async (request: ChatRequest): Promise<ChatReply> => {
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
    makeChange: vi.fn<(call: ToolCall) => Promise<ToolResult>>(),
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

describe('what is open', () => {
  it('is what the page says it is, until that page is left', () => {
    const { session } = setUp([])
    const leave = session.setAbout(WREN)
    expect(subjectNow(session.state())).toBe(WREN)
    leave()
    expect(subjectNow(session.state())).toBeNull()
  })

  it('is what was opened last, also when the page before says goodbye after that', () => {
    const { session } = setUp([])
    const leave = session.setAbout(WREN)
    session.setAbout(TASK)
    leave()
    expect(subjectNow(session.state())).toBe(TASK)
  })

  it('can be taken away, and stays away when it is opened again', () => {
    const { session } = setUp([])
    const leave = session.setAbout(WREN)
    session.dropAbout()
    expect(subjectNow(session.state())).toBeNull()
    leave()
    session.setAbout(TASK)
    expect(subjectNow(session.state())).toBe(TASK)
    session.setAbout({ ...WREN, kind: 'check' })
    expect(subjectNow(session.state())).toBeNull()
  })
})

describe('a question that is offered', () => {
  it('opens the agent and sends nothing before it is pressed', async () => {
    const { asked, session } = setUp([key('a', { isDefault: true, defaultModel: 'm1' })])
    await session.loadKeys()
    session.setAbout(TASK)
    session.offer()
    const question = offeredNow(session.state(), false)
    expect(session.state().open).toBe(true)
    expect(question).toEqual(readyQuestion(TASK))
    expect(asked).toEqual([])
    await session.askReady(question!)
    expect(asked[0]?.messages).toEqual([
      { role: 'user', ...readyQuestion(TASK), context: 'Today is Tuesday.' },
    ])
    expect(offeredNow(session.state(), false)).toBeNull()
  })

  it('goes on in the chat there is, and leaves what is being typed', async () => {
    const { asked, session } = setUp([key('a', { isDefault: true, defaultModel: 'm1' })])
    await session.loadKeys()
    await session.ask('Something else')
    session.setDraft('Half a')
    session.setAbout(TASK)
    session.offer()
    await session.askReady(readyQuestion(TASK))
    expect(asked[1]?.messages).toHaveLength(3)
    expect(session.state().draft).toBe('Half a')
  })

  it('takes back what had been taken away, and nothing else', () => {
    const { session } = setUp([])
    session.setAbout(WREN)
    session.dropAbout()
    session.setAbout(TASK)
    session.offer()
    session.setAbout(WREN)
    expect(subjectNow(session.state())).toBeNull()
    session.offer()
    expect(subjectNow(session.state())).toBe(WREN)
  })

  it('shows beside what it is about, and on the agent’s own page', () => {
    const { session } = setUp([])
    const leave = session.setAbout(TASK)
    session.offer()
    const now = (onItsPage: boolean) => offeredNow(session.state(), onItsPage)?.label
    expect(now(false)).toBe('Look into Hang an example door')
    leave()
    expect(now(false)).toBeUndefined()
    expect(now(true)).toBe('Look into Hang an example door')
    session.setAbout(WREN)
    expect(now(false)).toBeUndefined()
  })

  it('goes with what it is about, with a new chat and with another question', async () => {
    const { session } = setUp([key('a', { isDefault: true, defaultModel: 'm1' })])
    await session.loadKeys()
    session.setAbout(TASK)
    session.offer()
    session.dropAbout()
    expect(session.state().offered).toBeNull()
    session.offer()
    session.newChat()
    expect(session.state().offered).toBeNull()
    session.offer()
    await session.ask('Something else')
    expect(session.state().offered).toBeNull()
  })
})

describe('a question that is asked at once', () => {
  it('opens the agent and runs when a model is known', async () => {
    const { asked, session } = setUp([key('a', { isDefault: true, defaultModel: 'm1' })])
    await session.analyse(QUESTION)
    expect(session.state()).toMatchObject({ open: true, offered: null })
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

  it('is offered while no model is known, and asked when it is pressed', async () => {
    const { asked, session } = setUp([key('a', { isDefault: true })])
    await session.analyse(QUESTION)
    expect(session.state().open).toBe(true)
    expect(offeredNow(session.state(), false)).toBe(QUESTION)
    await session.askReady(QUESTION)
    expect(offeredNow(session.state(), false)).toBe(QUESTION)
    session.pickModel('m1')
    expect(asked).toEqual([])
    await session.askReady(QUESTION)
    expect(asked).toHaveLength(1)
    expect(session.state().offered).toBeNull()
  })

  it('is offered when there is no key yet', async () => {
    const { asked, session } = setUp([])
    await session.analyse(QUESTION)
    expect(session.state()).toMatchObject({ open: true, keys: [] })
    expect(offeredNow(session.state(), false)).toBe(QUESTION)
    expect(asked).toEqual([])
  })

  it('is not asked when it was taken away while the keys loaded', async () => {
    const { asked, needs, session } = setUp([])
    let answer: (keys: LlmKey[]) => void = () => {}
    needs.loadKeys.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)))
    session.setAbout(WREN)
    const asking = session.analyse(QUESTION)
    session.dropAbout()
    answer([key('a', { isDefault: true, defaultModel: 'm1' })])
    await asking
    expect(asked).toEqual([])
  })

  it('waits while a change is being made, so its result is not lost', async () => {
    const { asked, needs, session } = setUp([
      key('a', { isDefault: true, defaultModel: 'm1' }),
    ])
    const call = { id: 'c1', name: 'set_user_disabled', args: {} }
    needs.ask.mockResolvedValueOnce({
      message: {
        role: 'assistant',
        provider: LlmProvider.Openai,
        raw: [],
        text: '',
        calls: [call],
      },
      results: [],
      waiting: [{ call, title: 'x', danger: true, targets: [] }],
      stop: 'tools',
    })
    let made: (result: ToolResult) => void = () => {}
    needs.makeChange.mockReturnValueOnce(new Promise((resolve) => (made = resolve)))
    await session.loadKeys()
    await session.ask('Disable them')
    const confirming = session.chat.confirm('c1')
    await session.analyse(QUESTION)
    expect(offeredNow(session.state(), false)).toBe(QUESTION)
    made({ id: 'c1', name: call.name, text: '{}', isError: false })
    await confirming
    expect(asked).toHaveLength(1)
    expect(asked[0]?.messages).toHaveLength(3)
  })
})
