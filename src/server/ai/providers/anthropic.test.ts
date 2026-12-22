import { LlmProvider } from '@codegen/schema'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { ChatMessage } from '@/lib/ai/chat'

import { anthropic } from './anthropic'
import { fakeProvider, sentKey } from './fakeProvider.testing'

const KEY = 'sk-ant-made-up-for-tests'
const TOOL = {
  name: 'get_user',
  title: 'Get a user',
  description: 'One person.',
  inputSchema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] },
}

function answer(content: unknown[], stop_reason: string) {
  return {
    body: { id: 'msg_1', type: 'message', role: 'assistant', model: 'm', content, stop_reason },
  }
}

function ask(messages: ChatMessage[] = [{ role: 'user', text: 'Who is u1?' }]) {
  return anthropic.ask({ key: KEY, model: 'claude-x', system: 'Be brief.', tools: [TOOL], messages })
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('Claude, through the Messages API', () => {
  it('sends the key, the model, the rules, the tools and the question', async () => {
    const sent = fakeProvider(answer([{ type: 'text', text: 'Wren.' }], 'end_turn'))
    await ask()
    expect(sent).toHaveLength(1)
    expect(sent[0]?.url.href).toBe('https://api.anthropic.com/v1/messages')
    expect(sentKey(sent[0])).toBe(KEY)
    expect(sent[0]?.body).toEqual({
      model: 'claude-x',
      max_tokens: 16000,
      system: 'Be brief.',
      tools: [
        { name: 'get_user', description: 'One person.', input_schema: TOOL.inputSchema },
      ],
      messages: [{ role: 'user', content: 'Who is u1?' }],
      cache_control: { type: 'ephemeral' },
    })
  })

  it('never lets the environment change where a key goes', async () => {
    vi.stubEnv('ANTHROPIC_BASE_URL', 'https://somewhere-else.example')
    vi.stubEnv('ANTHROPIC_AUTH_TOKEN', 'another-credential')
    const sent = fakeProvider(answer([{ type: 'text', text: 'Wren.' }], 'end_turn'))
    await ask()
    expect(sent[0]?.url.host).toBe('api.anthropic.com')
    expect(sentKey(sent[0])).toBe(KEY)
  })

  it('sends the context with the question', async () => {
    const sent = fakeProvider(answer([{ type: 'text', text: 'Wren.' }], 'end_turn'))
    await ask([{ role: 'user', text: 'Who is this?', context: 'The admin is on /users/u1.' }])
    expect(sent[0]?.body.messages).toEqual([
      { role: 'user', content: 'Who is this?\n\n(The admin is on /users/u1.)' },
    ])
  })

  it('reads the tools it asks for, and keeps its whole message as it came', async () => {
    const content = [
      { type: 'thinking', thinking: '', signature: 'signed' },
      { type: 'text', text: 'Looking.' },
      { type: 'tool_use', id: 'toolu_1', name: 'get_user', input: { id: 'u1' } },
    ]
    fakeProvider(answer(content, 'tool_use'))
    expect(await ask()).toEqual({
      stop: 'tools',
      message: {
        role: 'assistant',
        provider: LlmProvider.Anthropic,
        raw: content,
        text: 'Looking.',
        calls: [{ id: 'toolu_1', name: 'get_user', args: { id: 'u1' } }],
      },
    })
  })

  it('sends its own message back unchanged, with every result in one message', async () => {
    const raw = [
      { type: 'thinking', thinking: '', signature: 'signed' },
      { type: 'tool_use', id: 'toolu_1', name: 'get_user', input: { id: 'u1' } },
      { type: 'tool_use', id: 'toolu_2', name: 'get_user', input: { id: 'u2' } },
    ]
    const sent = fakeProvider(answer([{ type: 'text', text: 'Done.' }], 'end_turn'))
    await ask([
      { role: 'user', text: 'Who are they?' },
      {
        role: 'assistant',
        provider: LlmProvider.Anthropic,
        raw,
        text: '',
        calls: [
          { id: 'toolu_1', name: 'get_user', args: { id: 'u1' } },
          { id: 'toolu_2', name: 'get_user', args: { id: 'u2' } },
        ],
      },
      {
        role: 'tools',
        results: [
          { id: 'toolu_1', name: 'get_user', text: '{"user":1}', isError: false },
          { id: 'toolu_2', name: 'get_user', text: 'User not found.', isError: true },
        ],
      },
    ])
    expect(sent[0]?.body.messages).toEqual([
      { role: 'user', content: 'Who are they?' },
      { role: 'assistant', content: raw },
      {
        role: 'user',
        content: [
          { type: 'tool_result', tool_use_id: 'toolu_1', content: '{"user":1}' },
          {
            type: 'tool_result',
            tool_use_id: 'toolu_2',
            content: 'User not found.',
            is_error: true,
          },
        ],
      },
    ])
  })

  it('rebuilds a message another provider wrote, so a chat can change key', async () => {
    const sent = fakeProvider(answer([{ type: 'text', text: 'Done.' }], 'end_turn'))
    await ask([
      { role: 'user', text: 'Who is u1?' },
      {
        role: 'assistant',
        provider: LlmProvider.Openai,
        raw: [{ type: 'reasoning', encrypted_content: 'theirs' }],
        text: 'Looking.',
        calls: [{ id: 'call.1', name: 'get_user', args: { id: 'u1' } }],
      },
      {
        role: 'tools',
        results: [{ id: 'call.1', name: 'get_user', text: '{}', isError: false }],
      },
    ])
    expect(JSON.stringify(sent[0]?.body)).not.toContain('encrypted_content')
    expect((sent[0]?.body.messages as unknown[]).slice(1)).toEqual([
      {
        role: 'assistant',
        content: [
          { type: 'text', text: 'Looking.' },
          { type: 'tool_use', id: 'call_1', name: 'get_user', input: { id: 'u1' } },
        ],
      },
      {
        role: 'user',
        content: [{ type: 'tool_result', tool_use_id: 'call_1', content: '{}' }],
      },
    ])
  })

  it.each([
    ['max_tokens', 'cut-off'],
    ['model_context_window_exceeded', 'cut-off'],
    ['refusal', 'refused'],
    // Whatever comes later: a reason this code does not know runs no tool.
    ['a_new_reason', 'cut-off'],
  ])('runs no tool after %s, and leaves the half message out', async (reason, stop) => {
    fakeProvider(
      answer(
        [
          { type: 'text', text: 'I was' },
          { type: 'tool_use', id: 'toolu_1', name: 'set_user_disabled', input: {} },
        ],
        reason,
      ),
    )
    expect(await ask()).toMatchObject({
      stop,
      message: { raw: null, calls: [], text: 'I was' },
    })
  })

  it('leaves out a reply that said nothing', async () => {
    const sent = fakeProvider(answer([{ type: 'text', text: 'Yes.' }], 'end_turn'))
    await ask([
      { role: 'user', text: 'One' },
      { role: 'assistant', provider: LlmProvider.Anthropic, raw: null, text: '', calls: [] },
      { role: 'user', text: 'Two' },
    ])
    expect(sent[0]?.body.messages).toEqual([
      { role: 'user', content: 'One' },
      { role: 'user', content: 'Two' },
    ])
  })

  it('lists the models the key can use', async () => {
    const sent = fakeProvider({
      body: {
        data: [
          { id: 'claude-b', display_name: 'Claude B', type: 'model', lifecycle: 'active' },
          { id: 'claude-a', display_name: 'Claude A', type: 'model', lifecycle: 'retired' },
        ],
        has_more: false,
        first_id: 'claude-b',
        last_id: 'claude-a',
      },
    })
    expect(await anthropic.models(KEY)).toEqual([{ id: 'claude-b', label: 'Claude B' }])
    expect(sent[0]?.url.pathname).toBe('/v1/models')
    expect(sentKey(sent[0])).toBe(KEY)
  })
})
