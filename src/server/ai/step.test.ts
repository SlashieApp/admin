import { LlmProvider } from '@codegen/schema'
import { print, type DocumentNode } from 'graphql'
import { describe, expect, it } from 'vitest'

import type { AssistantMessage, ChatStop, ToolCall } from '@/lib/ai/chat'
import type { AdminMcpClient } from '@/server/mcp/types'

import type { AskInput, LlmAdapter } from './providers/types'
import { agentStep } from './step'

const WREN = { id: 'u1', email: 'wren@example.com', profile: { name: 'Wren Example' } }

function setUp(calls: ToolCall[], stop: ChatStop = 'tools') {
  const asked: AskInput[] = []
  const ran: string[] = []
  const message: AssistantMessage = {
    role: 'assistant',
    provider: LlmProvider.Openai,
    raw: ['theirs'],
    text: 'Looking.',
    calls,
  }
  const adapter: LlmAdapter = {
    async ask(input) {
      asked.push(input)
      return { message, stop }
    },
    async models() {
      return []
    },
  }
  const client = {
    async graphql(document: DocumentNode) {
      const name = /(?:query|mutation)\s+(\w+)/.exec(print(document))?.[1] ?? ''
      ran.push(name)
      return (name === 'AdminUserForAssistant'
        ? { adminUsers: { items: [WREN] } }
        : {}) as never
    },
  } as unknown as AdminMcpClient
  const run = () =>
    agentStep({
      adapter,
      client,
      key: 'sk-raw',
      model: 'm',
      messages: [{ role: 'user', text: 'Hi' }],
    })
  return { asked, ran, message, run }
}

describe('one step of the agent', () => {
  it('gives the model its rules, every tool and the chat', async () => {
    const { asked, run } = setUp([], 'done')
    expect(await run()).toMatchObject({ results: [], waiting: [], stop: 'done' })
    expect(asked).toHaveLength(1)
    expect(asked[0]).toMatchObject({
      key: 'sk-raw',
      model: 'm',
      messages: [{ role: 'user', text: 'Hi' }],
    })
    expect(asked[0]?.system).toContain('Slashie')
    expect(asked[0]?.tools.length).toBeGreaterThan(20)
  })

  it('sends the same rules and tools every time, so a long chat stays valid', async () => {
    const { asked, run } = setUp([], 'done')
    await run()
    await run()
    expect(asked[1]?.system).toBe(asked[0]?.system)
    expect(JSON.stringify(asked[1]?.tools)).toBe(JSON.stringify(asked[0]?.tools))
  })

  it('runs what only reads, and holds what changes something', async () => {
    const { ran, message, run } = setUp([
      { id: 'a', name: 'get_user', args: { id: 'u1' } },
      { id: 'b', name: 'set_user_disabled', args: { id: 'u1', disabled: true } },
      { id: 'c', name: 'no_such_tool', args: {} },
    ])
    const reply = await run()
    expect(reply.message).toBe(message)
    expect(reply.results.map(({ id, isError }) => [id, isError])).toEqual([
      ['a', false],
      ['c', true],
    ])
    expect(reply.waiting.map((card) => card.call.id)).toEqual(['b'])
    expect(ran).not.toContain('AdminSetUserDisabled')
  })

  it('never shows a card for a change nobody can read', async () => {
    const { ran, run } = setUp([
      { id: 'b', name: 'set_user_disabled', args: {}, problem: 'The arguments could not be read.' },
    ])
    const reply = await run()
    expect(reply.waiting).toEqual([])
    expect(reply.results).toEqual([
      {
        id: 'b',
        name: 'set_user_disabled',
        text: 'The arguments could not be read.',
        isError: true,
      },
    ])
    expect(ran).toEqual([])
  })
})
