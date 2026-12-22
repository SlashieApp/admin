import { LlmProvider } from '@codegen/schema'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { ChatMessage } from '@/lib/ai/chat'

import { fakeProvider, sentKey } from './fakeProvider.testing'
import { openai, xai } from './openaiResponses'

const KEY = 'sk-made-up-for-tests'
const TOOL = {
  name: 'get_user',
  title: 'Get a user',
  description: 'One person.',
  inputSchema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] },
}
const REASONING = { type: 'reasoning', id: 'rs_1', summary: [], encrypted_content: 'sealed' }
const CALL = {
  type: 'function_call',
  id: 'fc_1',
  call_id: 'call_1',
  name: 'get_user',
  arguments: '{"id":"u1"}',
  status: 'completed',
}

function said(text: string) {
  return {
    type: 'message',
    id: 'msg_1',
    role: 'assistant',
    status: 'completed',
    content: [{ type: 'output_text', text, annotations: [] }],
  }
}

function answer(output: unknown[], more: Record<string, unknown> = {}) {
  return { body: { id: 'resp_1', object: 'response', status: 'completed', output, ...more } }
}

function ask(messages: ChatMessage[] = [{ role: 'user', text: 'Who is u1?' }], provider = openai) {
  return provider.ask({ key: KEY, model: 'gpt-x', system: 'Be brief.', tools: [TOOL], messages })
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('OpenAI and xAI, through the Responses API', () => {
  it('sends the key, the model, the rules, the tools and the question, and stores nothing', async () => {
    const sent = fakeProvider(answer([said('Wren.')]))
    await ask()
    expect(sent[0]?.url.href).toBe('https://api.openai.com/v1/responses')
    expect(sentKey(sent[0])).toBe(KEY)
    expect(sent[0]?.body).toEqual({
      model: 'gpt-x',
      store: false,
      max_output_tokens: 16000,
      input: [
        { role: 'system', content: 'Be brief.' },
        { role: 'user', content: 'Who is u1?' },
      ],
      tools: [
        {
          type: 'function',
          name: 'get_user',
          description: 'One person.',
          parameters: TOOL.inputSchema,
          strict: false,
        },
      ],
    })
  })

  it('talks to xAI the same way, at its own address', async () => {
    const sent = fakeProvider(answer([said('Wren.')]))
    const reply = await ask(undefined, xai)
    expect(sent[0]?.url.href).toBe('https://api.x.ai/v1/responses')
    // Without it, xAI's reasoning could not be sent back on the next step.
    expect(sent[0]?.body.include).toEqual(['reasoning.encrypted_content'])
    expect(reply.message.provider).toBe(LlmProvider.Xai)
  })

  it('never lets the environment change where a key goes', async () => {
    vi.stubEnv('OPENAI_BASE_URL', 'https://somewhere-else.example/v1')
    vi.stubEnv('OPENAI_ORG_ID', 'org-from-env')
    const sent = fakeProvider(answer([said('Wren.')]))
    await ask()
    expect(sent[0]?.url.host).toBe('api.openai.com')
    expect(sent[0]?.headers.get('openai-organization')).toBeNull()
  })

  it('reads the tools it asks for, and keeps its whole output as it came', async () => {
    fakeProvider(answer([REASONING, said('Looking.'), CALL]))
    expect(await ask()).toEqual({
      stop: 'tools',
      message: {
        role: 'assistant',
        provider: LlmProvider.Openai,
        raw: [REASONING, said('Looking.'), CALL],
        text: 'Looking.',
        calls: [{ id: 'call_1', name: 'get_user', args: { id: 'u1' } }],
      },
    })
  })

  it('sends its own output back unchanged, then the results', async () => {
    const sent = fakeProvider(answer([said('Done.')]))
    await ask([
      { role: 'user', text: 'Who is u1?' },
      {
        role: 'assistant',
        provider: LlmProvider.Openai,
        raw: [REASONING, CALL],
        text: '',
        calls: [{ id: 'call_1', name: 'get_user', args: { id: 'u1' } }],
      },
      {
        role: 'tools',
        results: [{ id: 'call_1', name: 'get_user', text: 'User not found.', isError: true }],
      },
    ])
    expect((sent[0]?.body.input as unknown[]).slice(2)).toEqual([
      REASONING,
      CALL,
      {
        type: 'function_call_output',
        call_id: 'call_1',
        output: 'Error: User not found.',
      },
    ])
  })

  it('rebuilds a message another provider wrote', async () => {
    const sent = fakeProvider(answer([said('Done.')]))
    await ask([
      { role: 'user', text: 'Who is u1?' },
      {
        role: 'assistant',
        provider: LlmProvider.Anthropic,
        raw: [{ type: 'thinking', signature: 'theirs' }],
        text: 'Looking.',
        calls: [{ id: 'toolu_1', name: 'get_user', args: { id: 'u1' } }],
      },
    ])
    expect((sent[0]?.body.input as unknown[]).slice(2)).toEqual([
      { role: 'assistant', content: 'Looking.' },
      {
        type: 'function_call',
        call_id: 'toolu_1',
        name: 'get_user',
        arguments: '{"id":"u1"}',
      },
    ])
  })

  it('marks a call whose arguments cannot be read', async () => {
    fakeProvider(answer([{ ...CALL, arguments: '{"id":' }, { ...CALL, arguments: '[1]' }]))
    const { message } = await ask()
    for (const call of message.calls) {
      expect(call.args).toEqual({})
      expect(call.problem).toMatch(/could not be read/)
    }
  })

  it.each([
    [{ status: 'incomplete', incomplete_details: { reason: 'max_output_tokens' } }, 'cut-off'],
    [{ status: 'incomplete', incomplete_details: { reason: 'content_filter' } }, 'refused'],
  ])('runs no tool after %o', async (more, stop) => {
    fakeProvider(answer([said('I was'), CALL], more))
    expect(await ask()).toMatchObject({
      stop,
      message: { raw: null, calls: [], text: 'I was' },
    })
  })

  it('shows a refusal in the model’s own words', async () => {
    fakeProvider(
      answer([{ ...said(''), content: [{ type: 'refusal', refusal: 'I cannot help.' }] }]),
    )
    expect(await ask()).toMatchObject({
      stop: 'refused',
      message: { text: 'I cannot help.', raw: null },
    })
  })

  it('fails with the provider’s words when the run failed', async () => {
    fakeProvider(
      answer([], { status: 'failed', error: { code: 'server_error', message: 'It broke.' } }),
    )
    await expect(ask()).rejects.toThrow('It broke.')
  })

  it('lists chat models only, newest first', async () => {
    const models = [
      { id: 'text-embedding-3', created: 9 },
      { id: 'gpt-old', created: 1 },
      { id: 'gpt-new', created: 5 },
      { id: 'gpt-image-2', created: 6 },
      { id: 'gpt-realtime', created: 7 },
      { id: 'whisper-1', created: 8 },
    ].map((model) => ({ ...model, object: 'model', owned_by: 'x' }))
    const sent = fakeProvider({ body: { object: 'list', data: models } })
    expect(await openai.models(KEY)).toEqual([
      { id: 'gpt-new', label: 'gpt-new' },
      { id: 'gpt-old', label: 'gpt-old' },
    ])
    expect(sent[0]?.url.href).toBe('https://api.openai.com/v1/models')
  })
})
