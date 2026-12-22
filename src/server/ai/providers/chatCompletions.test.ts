import { LlmProvider } from '@codegen/schema'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { ChatMessage } from '@/lib/ai/chat'

import { gemini, openrouter } from './chatCompletions'
import { fakeProvider, sentKey } from './fakeProvider.testing'

const KEY = 'made-up-key-for-tests'
const TOOLS = [
  {
    name: 'update_task',
    title: 'Update a task',
    description: 'Edit a task.',
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      required: ['id'],
      properties: {
        id: { type: 'string', description: 'Task id.' },
        budget: {
          type: 'object',
          additionalProperties: false,
          required: [],
          properties: { amount: { type: 'number', exclusiveMinimum: 0 } },
        },
        paymentMethods: {
          type: 'array',
          uniqueItems: true,
          minItems: 1,
          items: { type: 'string', enum: ['CASH'] },
        },
      },
    },
  },
  {
    name: 'feedback_summary',
    title: 'Feedback summary',
    description: 'Counts.',
    inputSchema: { type: 'object', properties: {}, required: [], additionalProperties: false },
  },
]
const SIGNED_CALL = {
  id: 'call_1',
  type: 'function',
  function: { name: 'update_task', arguments: '{"id":"t1"}' },
  extra_content: { google: { thought_signature: 'signed' } },
}

function answer(message: Record<string, unknown>, finish_reason = 'stop') {
  return {
    body: {
      id: 'c1',
      object: 'chat.completion',
      choices: [{ index: 0, finish_reason, message: { role: 'assistant', ...message } }],
    },
  }
}

function ask(messages: ChatMessage[] = [{ role: 'user', text: 'Hello' }], provider = gemini) {
  return provider.ask({ key: KEY, model: 'gem-x', system: 'Be brief.', tools: TOOLS, messages })
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('Gemini and OpenRouter, through Chat Completions', () => {
  it('sends the key, the model, the rules and the question to Gemini', async () => {
    const sent = fakeProvider(answer({ content: 'Hi.' }))
    await ask()
    expect(sent[0]?.url.href).toBe(
      'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
    )
    expect(sentKey(sent[0])).toBe(KEY)
    expect(sent[0]?.body).toMatchObject({
      model: 'gem-x',
      max_completion_tokens: 16000,
      messages: [
        { role: 'system', content: 'Be brief.' },
        { role: 'user', content: 'Hello' },
      ],
    })
  })

  it('talks to OpenRouter the same way, at its own address', async () => {
    const sent = fakeProvider(answer({ content: 'Hi.' }))
    const reply = await ask(undefined, openrouter)
    expect(sent[0]?.url.href).toBe('https://openrouter.ai/api/v1/chat/completions')
    expect(reply.message.provider).toBe(LlmProvider.Openrouter)
  })

  it('sends only the parts of a schema that every model behind it takes', async () => {
    const sent = fakeProvider(answer({ content: 'Hi.' }))
    await ask()
    expect(sent[0]?.body.tools).toEqual([
      {
        type: 'function',
        function: {
          name: 'update_task',
          description: 'Edit a task.',
          parameters: {
            type: 'object',
            required: ['id'],
            properties: {
              id: { type: 'string', description: 'Task id.' },
              budget: { type: 'object', properties: { amount: { type: 'number' } } },
              paymentMethods: {
                type: 'array',
                minItems: 1,
                items: { type: 'string', enum: ['CASH'] },
              },
            },
          },
        },
      },
      // No arguments at all, instead of an object with nothing in it.
      { type: 'function', function: { name: 'feedback_summary', description: 'Counts.' } },
    ])
  })

  it('reads the tools it asks for, whatever the finish reason says', async () => {
    for (const finish of ['tool_calls', 'stop']) {
      fakeProvider(answer({ content: null, tool_calls: [SIGNED_CALL] }, finish))
      expect(await ask()).toEqual({
        stop: 'tools',
        message: {
          role: 'assistant',
          provider: LlmProvider.GoogleGemini,
          raw: { role: 'assistant', content: null, tool_calls: [SIGNED_CALL] },
          text: '',
          calls: [{ id: 'call_1', name: 'update_task', args: { id: 't1' } }],
        },
      })
    }
  })

  it('gives a call without an id one, so its result can be matched', async () => {
    fakeProvider(
      answer({
        content: null,
        tool_calls: [
          { ...SIGNED_CALL, id: '' },
          { ...SIGNED_CALL, id: '' },
        ],
      }),
    )
    const { message } = await ask()
    const ids = message.calls.map((call) => call.id)
    expect(new Set(ids).size).toBe(2)
    expect((message.raw as { tool_calls: { id: string }[] }).tool_calls.map((c) => c.id)).toEqual(ids)
  })

  it('sends its own message back unchanged, signature included, then each result', async () => {
    const raw = {
      role: 'assistant',
      content: null,
      tool_calls: [SIGNED_CALL],
      reasoning_details: [{ type: 'reasoning.encrypted', data: 'sealed' }],
    }
    const sent = fakeProvider(answer({ content: 'Done.' }))
    await ask([
      { role: 'user', text: 'Hello' },
      {
        role: 'assistant',
        provider: LlmProvider.GoogleGemini,
        raw,
        text: '',
        calls: [{ id: 'call_1', name: 'update_task', args: { id: 't1' } }],
      },
      {
        role: 'tools',
        results: [{ id: 'call_1', name: 'update_task', text: 'No.', isError: true }],
      },
    ])
    expect((sent[0]?.body.messages as unknown[]).slice(2)).toEqual([
      raw,
      { role: 'tool', tool_call_id: 'call_1', content: 'Error: No.' },
    ])
  })

  it('rebuilds a message another provider wrote', async () => {
    const sent = fakeProvider(answer({ content: 'Done.' }))
    await ask([
      { role: 'user', text: 'Hello' },
      {
        role: 'assistant',
        provider: LlmProvider.Openrouter,
        raw: { role: 'assistant', content: 'x', reasoning_details: ['theirs'] },
        text: 'Looking.',
        calls: [{ id: 'c9', name: 'update_task', args: { id: 't1' } }],
      },
    ])
    expect((sent[0]?.body.messages as unknown[]).slice(2)).toEqual([
      {
        role: 'assistant',
        content: 'Looking.',
        tool_calls: [
          {
            id: 'c9',
            type: 'function',
            function: { name: 'update_task', arguments: '{"id":"t1"}' },
          },
        ],
      },
    ])
  })

  it.each([
    ['length', 'cut-off'],
    ['content_filter', 'refused'],
  ])('runs no tool after %s', async (finish, stop) => {
    fakeProvider(answer({ content: 'I was', tool_calls: [SIGNED_CALL] }, finish))
    expect(await ask()).toMatchObject({
      stop,
      message: { raw: null, calls: [], text: 'I was' },
    })
  })

  it('fails when there is no answer in the answer', async () => {
    fakeProvider({ body: { error: { message: 'Upstream is down.' } } })
    await expect(ask(undefined, openrouter)).rejects.toThrow('Upstream is down.')
  })

  it('fails when the model behind OpenRouter broke in the middle', async () => {
    const broken = answer({ content: 'I was' }, 'error')
    Object.assign(broken.body.choices[0]!, { error: { code: 502, message: 'It broke.' } })
    fakeProvider(broken)
    await expect(ask(undefined, openrouter)).rejects.toThrow('It broke.')
  })

  it('lists Gemini’s chat models without the prefix', async () => {
    const sent = fakeProvider({
      body: {
        object: 'list',
        data: [
          { id: 'models/gemini-x-flash', object: 'model', owned_by: 'google' },
          { id: 'models/gemini-embedding-001', object: 'model', owned_by: 'google' },
          { id: 'models/veo-9', object: 'model', owned_by: 'google' },
        ],
      },
    })
    expect(await gemini.models(KEY)).toEqual([
      { id: 'gemini-x-flash', label: 'gemini-x-flash' },
    ])
    expect(sent[0]?.url.href).toBe(
      'https://generativelanguage.googleapis.com/v1beta/openai/models',
    )
  })

  it('asks OpenRouter only for models that can use tools, by name', async () => {
    const sent = fakeProvider({
      body: { data: [{ id: 'maker/model', name: 'Maker: Model', created: 1 }] },
    })
    expect(await openrouter.models(KEY)).toEqual([
      { id: 'maker/model', label: 'Maker: Model' },
    ])
    expect(sent[0]?.url.href).toBe(
      'https://openrouter.ai/api/v1/models?supported_parameters=tools',
    )
  })
})
