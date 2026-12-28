import { LlmProvider } from '@codegen/schema'
import { describe, expect, it } from 'vitest'

import type { AgentChatState } from './agentChat'
import type { AssistantMessage, ToolCall, WaitingCall } from './chat'
import { CHAT_NOTICES, chatItems, linkFor, readable } from './chatView'

const EMPTY: AgentChatState = {
  messages: [],
  settled: [],
  waiting: [],
  busy: null,
  error: null,
  notice: null,
  hasLast: false,
}
const lookup: ToolCall = { id: 'a', name: 'get_user', args: { id: 'u1' } }
const change: ToolCall = { id: 'b', name: 'set_user_disabled', args: { id: 'u1', disabled: true } }
const card: WaitingCall = {
  call: change,
  title: 'x',
  danger: true,
  targets: [{ label: 'Wren', href: '/users/u1' }],
}

function says(text: string, calls: ToolCall[] = []): AssistantMessage {
  return { role: 'assistant', provider: LlmProvider.Openai, raw: null, text, calls }
}

describe('chatItems: what the chat shows', () => {
  it('shows a button’s label in place of its long question', () => {
    const items = chatItems({
      ...EMPTY,
      messages: [
        { role: 'user', text: 'Long question', label: 'Analyse Wren', context: 'Today' },
        { role: 'user', text: 'Short one' },
      ],
    })
    expect(items).toMatchObject([
      { kind: 'question', text: 'Analyse Wren' },
      { kind: 'question', text: 'Short one' },
    ])
  })

  it('shows words, then what was looked up, then a card that waits', () => {
    const found = { id: 'a', name: 'get_user', text: '{}', isError: false }
    const items = chatItems({
      ...EMPTY,
      messages: [says('Looking.', [lookup, change])],
      settled: [found],
      waiting: [card],
    })
    expect(items).toMatchObject([
      { kind: 'answer', text: 'Looking.' },
      { kind: 'lookup', call: lookup, result: found },
      { kind: 'card', card },
    ])
  })

  it('keeps an answered change in its place, with what came of it', () => {
    const result = (more: object) => ({ id: 'b', name: change.name, text: 'x', isError: false, ...more })
    const outcome = (more: object) => {
      const items = chatItems({
        ...EMPTY,
        messages: [says('', [change]), { role: 'tools', results: [result(more)] }],
      })
      return items[0]?.kind === 'change' ? items[0].outcome : null
    }
    expect(outcome({})).toBe('made')
    expect(outcome({ isError: true })).toBe('failed')
    expect(outcome({ isError: true, declined: true })).toBe('declined')
  })

  it('never mixes up two replies whose calls have the same id', () => {
    const items = chatItems({
      ...EMPTY,
      messages: [
        says('', [lookup]),
        { role: 'tools', results: [{ id: 'a', name: 'get_user', text: 'first', isError: false }] },
        says('', [lookup]),
        { role: 'tools', results: [{ id: 'a', name: 'get_user', text: 'second', isError: false }] },
      ],
    })
    expect(items.map((item) => item.kind === 'lookup' && item.result.text)).toEqual([
      'first',
      'second',
    ])
    expect(new Set(items.map((item) => item.key)).size).toBe(2)
  })

  it('has words for every reason to stop', () => {
    expect(Object.keys(CHAT_NOTICES).sort()).toEqual([
      'cut-off',
      'many-steps',
      'refused',
      'stopped',
    ])
    expect(CHAT_NOTICES.refused.action).toBeNull()
  })
})

describe('readable: what a tool answered, laid out to read', () => {
  it('puts each part of the data on its own line', () => {
    expect(readable('{"user":{"name":"Wren"}}')).toBe(
      '{\n  "user": {\n    "name": "Wren"\n  }\n}',
    )
  })

  it('leaves words as they are, and cuts what is very long', () => {
    expect(readable('No worker with that id.')).toBe('No worker with that id.')
    expect(readable('x'.repeat(9_000))).toMatch(/^x{4000}\n…$/)
  })
})

describe('linkFor: the only links an answer may hold', () => {
  it.each([
    '/users/u1',
    '/tasks/t1',
    '/inbox/reports?id=r1',
    '/feedback?id=f1',
    '/wiki?path=01-Product%2FGetting%20started.md',
    '/reports',
    '/issues?repo=web',
  ])('keeps %s', (href) => {
    expect(linkFor(href)).toBe(href)
  })

  it.each([
    'https://evil.example/?q=secret',
    '//evil.example/users/u1',
    '/\\evil.example',
    'javascript:alert(1)',
    '/api/version',
    '/users/../api/version',
    '/login',
    undefined,
  ])('drops %s', (href) => {
    expect(linkFor(href)).toBeNull()
  })
})
