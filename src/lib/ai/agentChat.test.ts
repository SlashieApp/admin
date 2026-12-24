import { LlmProvider } from '@codegen/schema'
import { describe, expect, it, vi } from 'vitest'

import { createAgentChat, MAX_STEPS } from './agentChat'
import type {
  AssistantMessage,
  ChatReply,
  ChatRequest,
  ToolCall,
  ToolResult,
  WaitingCall,
} from './chat'

const read = (id: string): ToolCall => ({ id, name: 'get_user', args: { id: 'u1' } })
const change = (id: string): ToolCall => ({
  id,
  name: 'set_user_disabled',
  args: { id: 'u1', disabled: true },
})
const found = (id: string): ToolResult => ({ id, name: 'get_user', text: '{}', isError: false })
const WREN = { label: 'Wren Example', href: '/users/u1' }
const card = (call: ToolCall): WaitingCall => ({
  call,
  title: 'Disable or re-enable a user',
  danger: true,
  targets: [WREN],
})

function says(text: string, calls: ToolCall[] = []): AssistantMessage {
  return { role: 'assistant', provider: LlmProvider.Openai, raw: [text], text, calls }
}

const done = (text = 'Done.'): ChatReply => ({
  message: says(text),
  results: [],
  waiting: [],
  stop: 'done',
})

function setUp(...replies: Array<ChatReply | Error | (() => Promise<ChatReply>)>) {
  const asked: ChatRequest[] = []
  const signals: AbortSignal[] = []
  const makeChange = vi.fn(
    async (call: ToolCall): Promise<ToolResult> => ({
      id: call.id,
      name: call.name,
      text: '{"message":"Done"}',
      isError: false,
    }),
  )
  const changed = vi.fn()
  const choice = { keyId: 'k1', model: 'm1' }
  const chat = createAgentChat({
    async ask(request, signal) {
      asked.push(request)
      signals.push(signal)
      const next = replies.length > 1 ? replies.shift() : replies[0]
      if (next instanceof Error) throw next
      return typeof next === 'function' ? next() : next!
    },
    makeChange,
    choice: () => ({ ...choice }),
    changed,
  })
  return { asked, signals, makeChange, changed, choice, chat }
}

describe('a chat with the agent', () => {
  it('asks with the chosen key and model, and keeps the answer', async () => {
    const { asked, chat } = setUp(done('Hello.'))
    await chat.send({ text: 'Hi' })
    expect(asked).toEqual([
      { keyId: 'k1', model: 'm1', messages: [{ role: 'user', text: 'Hi' }] },
    ])
    expect(chat.state()).toMatchObject({ busy: null, error: null, notice: null, waiting: [] })
    expect(chat.state().messages).toEqual([{ role: 'user', text: 'Hi' }, says('Hello.')])
  })

  it('says it is thinking while it waits', async () => {
    const { chat } = setUp(done())
    const seen: unknown[] = []
    chat.subscribe(() => seen.push(chat.state().busy))
    await chat.send({ text: 'Hi' })
    expect(seen[0]).toBe('thinking')
    expect(seen.at(-1)).toBeNull()
  })

  it('goes on by itself after a lookup', async () => {
    const { asked, chat } = setUp(
      { message: says('Looking.', [read('a')]), results: [found('a')], waiting: [], stop: 'tools' },
      done(),
    )
    await chat.send({ text: 'Who is u1?' })
    expect(asked).toHaveLength(2)
    expect(asked[1]?.messages.at(-1)).toEqual({ role: 'tools', results: [found('a')] })
  })

  it('uses the key and model chosen now, so they can change in the middle', async () => {
    const { asked, choice, chat } = setUp(done())
    await chat.send({ text: 'One' })
    choice.keyId = 'k2'
    choice.model = 'm2'
    await chat.send({ text: 'Two' })
    expect(asked[1]).toMatchObject({ keyId: 'k2', model: 'm2' })
    expect(asked[1]?.messages).toHaveLength(3)
  })

  it('keeps each step’s chat as it was, only longer', async () => {
    const { asked, chat } = setUp(
      { message: says('', [read('a')]), results: [found('a')], waiting: [], stop: 'tools' },
      done(),
    )
    await chat.send({ text: 'Hi' })
    expect(asked[1]?.messages.slice(0, 1)).toEqual(asked[0]?.messages)
  })
})

describe('a change', () => {
  const asksForChange: ChatReply = {
    message: says('I will disable it.', [change('b')]),
    results: [],
    waiting: [card(change('b'))],
    stop: 'tools',
  }

  it('waits for the admin and does nothing before', async () => {
    const { asked, makeChange, chat } = setUp(asksForChange, done())
    await chat.send({ text: 'Disable u1' })
    expect(chat.state()).toMatchObject({ busy: null, waiting: [card(change('b'))] })
    expect(makeChange).not.toHaveBeenCalled()
    expect(asked).toHaveLength(1)
  })

  it('is made once when the admin confirms, and the model hears the result', async () => {
    const { asked, makeChange, changed, chat } = setUp(asksForChange, done())
    await chat.send({ text: 'Disable u1' })
    await Promise.all([chat.confirm('b'), chat.confirm('b')])
    expect(makeChange).toHaveBeenCalledTimes(1)
    expect(makeChange).toHaveBeenCalledWith(change('b'))
    expect(changed).toHaveBeenCalledTimes(1)
    expect(asked).toHaveLength(2)
    // Who it was about stays with it: the card is gone.
    expect(asked[1]?.messages.at(-1)).toMatchObject({
      role: 'tools',
      results: [{ id: 'b', isError: false, targets: [WREN] }],
    })
    expect(chat.state().waiting).toEqual([])
  })

  it('is never made when the admin declines, and the model is told', async () => {
    const { asked, makeChange, changed, chat } = setUp(asksForChange, done())
    await chat.send({ text: 'Disable u1' })
    await chat.decline('b')
    expect(makeChange).not.toHaveBeenCalled()
    expect(changed).not.toHaveBeenCalled()
    expect(asked[1]?.messages.at(-1)).toEqual({
      role: 'tools',
      results: [
        {
          id: 'b',
          name: 'set_user_disabled',
          text: 'The admin declined this. Nothing was changed.',
          isError: true,
          targets: [WREN],
          declined: true,
        },
      ],
    })
  })

  it('goes on only when every card is answered, with the results in the order asked', async () => {
    const { asked, chat } = setUp(
      {
        message: says('', [change('b'), read('a'), change('c')]),
        results: [found('a')],
        waiting: [card(change('b')), card(change('c'))],
        stop: 'tools',
      },
      done(),
    )
    await chat.send({ text: 'Do both' })
    await chat.confirm('c')
    expect(asked).toHaveLength(1)
    expect(chat.state().waiting.map((waiting) => waiting.call.id)).toEqual(['b'])
    expect(chat.state().settled.map((result) => result.id)).toEqual(['a', 'c'])
    await chat.decline('b')
    const last = asked[1]?.messages.at(-1)
    expect(last?.role === 'tools' && last.results.map((result) => result.id)).toEqual([
      'b',
      'a',
      'c',
    ])
  })

  it('is dropped when the admin writes something else instead', async () => {
    const { asked, makeChange, chat } = setUp(asksForChange, done())
    await chat.send({ text: 'Disable u1' })
    await chat.send({ text: 'No, wait' })
    expect(makeChange).not.toHaveBeenCalled()
    expect(chat.state().waiting).toEqual([])
    expect(asked[1]?.messages.slice(-2)).toMatchObject([
      { role: 'tools', results: [{ id: 'b', isError: true, declined: true }] },
      { role: 'user', text: 'No, wait' },
    ])
  })
})

describe('when it does not go to plan', () => {
  it('shows the error and can ask the same thing again', async () => {
    const { asked, chat } = setUp(new Error('xAI (Grok) is busy.'), done())
    await chat.send({ text: 'Hi' })
    expect(chat.state()).toMatchObject({ busy: null, error: 'xAI (Grok) is busy.' })
    await chat.goOn()
    expect(asked[1]).toEqual(asked[0])
    expect(chat.state()).toMatchObject({ error: null })
  })

  it('stops at once, drops a late answer, and can go on', async () => {
    let answer: (reply: ChatReply) => void = () => {}
    const late = () => new Promise<ChatReply>((resolve) => (answer = resolve))
    const { asked, signals, chat } = setUp(late, done('Second.'))
    const sending = chat.send({ text: 'Hi' })
    chat.stop()
    expect(signals[0]?.aborted).toBe(true)
    expect(chat.state()).toMatchObject({ busy: null, notice: 'stopped' })
    answer(done('Too late.'))
    await sending
    expect(chat.state().messages).toEqual([{ role: 'user', text: 'Hi' }])
    await chat.goOn()
    expect(asked[1]).toEqual(asked[0])
    expect(chat.state().messages.at(-1)).toEqual(says('Second.'))
  })

  it('takes one message at a time', async () => {
    const { asked, chat } = setUp(done())
    await Promise.all([chat.send({ text: 'One' }), chat.send({ text: 'Two' })])
    expect(asked).toHaveLength(1)
  })

  it.each(['cut-off', 'refused'] as const)('says so when the answer was %s', async (stop) => {
    const half: AssistantMessage = { ...says('I was'), raw: null }
    const { chat } = setUp({ message: half, results: [], waiting: [], stop })
    await chat.send({ text: 'Hi' })
    expect(chat.state()).toMatchObject({ busy: null, notice: stop })
    expect(chat.state().messages.at(-1)).toEqual(half)
  })

  it('asks the model to go on after half an answer', async () => {
    const half: AssistantMessage = { ...says('I was'), raw: null }
    const { asked, chat } = setUp(
      { message: half, results: [], waiting: [], stop: 'cut-off' },
      done(),
    )
    await chat.send({ text: 'Hi' })
    await chat.goOn()
    expect(asked[1]?.messages.at(-1)).toMatchObject({ role: 'user', label: 'Go on' })
  })

  it('stops an agent that keeps looking things up, and lets the admin decide', async () => {
    const { asked, chat } = setUp({
      message: says('', [read('a')]),
      results: [found('a')],
      waiting: [],
      stop: 'tools',
    })
    await chat.send({ text: 'Hi' })
    expect(asked).toHaveLength(MAX_STEPS)
    expect(chat.state()).toMatchObject({ busy: null, notice: 'many-steps' })
    await chat.goOn()
    expect(asked).toHaveLength(MAX_STEPS * 2)
  })

  it('starts clean, and forgets an answer still on its way', async () => {
    let answer: (reply: ChatReply) => void = () => {}
    const { signals, chat } = setUp(() => new Promise<ChatReply>((resolve) => (answer = resolve)))
    const sending = chat.send({ text: 'Hi' })
    chat.restart()
    answer(done())
    await sending
    expect(signals[0]?.aborted).toBe(true)
    expect(chat.state()).toEqual({
      messages: [],
      settled: [],
      waiting: [],
      busy: null,
      error: null,
      notice: null,
      hasLast: true,
    })
  })

  it('brings back the chat before, until something is asked in the new one', async () => {
    const { chat } = setUp(done('First.'), done('Second.'))
    await chat.send({ text: 'One' })
    const before = chat.state()
    chat.restart()
    expect(chat.state()).toMatchObject({ messages: [], hasLast: true })
    // Pressed twice, there is still one to bring back.
    chat.restart()
    chat.bringBack()
    expect(chat.state()).toEqual(before)
    chat.restart()
    await chat.send({ text: 'Two' })
    expect(chat.state().hasLast).toBe(false)
    chat.bringBack()
    expect(chat.state().messages).toHaveLength(2)
    expect(chat.state().messages[0]).toMatchObject({ text: 'Two' })
  })

  it('brings back a chat that was thinking as one that was stopped', async () => {
    const { chat } = setUp(() => new Promise<ChatReply>(() => {}))
    void chat.send({ text: 'One' })
    chat.restart()
    chat.bringBack()
    expect(chat.state()).toMatchObject({ busy: null, notice: 'stopped', hasLast: false })
    expect(chat.state().messages).toHaveLength(1)
  })

  it('does not restart in the middle of a change', async () => {
    let finish: () => void = () => {}
    const { makeChange, chat } = setUp(
      {
        message: says('', [change('b')]),
        results: [],
        waiting: [card(change('b'))],
        stop: 'tools',
      },
      done(),
    )
    makeChange.mockImplementation(
      (call) =>
        new Promise((resolve) => {
          finish = () => resolve({ id: call.id, name: call.name, text: 'ok', isError: false })
        }),
    )
    await chat.send({ text: 'Disable u1' })
    const confirming = chat.confirm('b')
    chat.restart()
    chat.stop()
    expect(chat.state().busy).toBe('changing')
    finish()
    await confirming
    expect(chat.state().messages).toHaveLength(4)
  })
})
