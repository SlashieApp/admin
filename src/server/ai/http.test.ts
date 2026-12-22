import { LlmProvider } from '@codegen/schema'
import { describe, expect, it, vi } from 'vitest'

import type { ChatRequest, ToolCall } from '@/lib/ai/chat'
import type { AdminMcpClient } from '@/server/mcp/types'

import { AgentError } from './errors'
import { handleChat, handleConfirm, handleModels, type AgentAccess } from './http'
import type { LlmAdapter } from './providers/types'

const RAW = 'sk-raw-key-for-tests'

function setUp(over: { token?: string | null; adapter?: Partial<LlmAdapter> } = {}) {
  const adapter: LlmAdapter = {
    ask: vi.fn(async () => ({
      stop: 'done' as const,
      message: {
        role: 'assistant' as const,
        provider: LlmProvider.Openai,
        raw: [],
        text: 'Hello.',
        calls: [],
      },
    })),
    models: vi.fn(async () => [{ id: 'm1', label: 'Model 1' }]),
    ...over.adapter,
  }
  const graphql = vi.fn(async () => ({ adminSetUserDisabled: { id: 'u1', disabled: true } }))
  const access = {
    token: async () => (over.token === undefined ? 'admin-jwt' : over.token),
    openKey: vi.fn(async () => ({ key: RAW, provider: LlmProvider.Openai })),
    clientFor: vi.fn(() => ({ graphql }) as unknown as AdminMcpClient),
    adapterFor: vi.fn(() => adapter),
  } satisfies AgentAccess
  return { access, adapter, graphql }
}

const CHAT: ChatRequest = {
  keyId: 'k1',
  model: 'gpt-x',
  messages: [{ role: 'user', text: 'Hi' }],
}

function post(body: unknown, headers: Record<string, string> = {}) {
  return new Request('https://admin.slashie.app/api/ai/chat', {
    method: 'POST',
    headers: {
      host: 'admin.slashie.app',
      origin: 'https://admin.slashie.app',
      'content-type': 'application/json',
      ...headers,
    },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
}

async function said(response: Response) {
  return { status: response.status, body: await response.json() }
}

describe('POST /api/ai/chat', () => {
  it('opens the chosen key as the signed-in admin and answers one step', async () => {
    const { access, adapter } = setUp()
    const answer = await said(await handleChat(post(CHAT), access))
    expect(answer).toMatchObject({ status: 200, body: { stop: 'done', results: [], waiting: [] } })
    expect(access.openKey).toHaveBeenCalledWith('k1', 'admin-jwt')
    expect(access.adapterFor).toHaveBeenCalledWith(LlmProvider.Openai)
    expect(access.clientFor).toHaveBeenCalledWith('admin-jwt')
    expect(adapter.ask).toHaveBeenCalledWith(
      expect.objectContaining({ key: RAW, model: 'gpt-x', messages: CHAT.messages }),
    )
    expect(JSON.stringify(answer.body)).not.toContain(RAW)
  })

  it.each([
    ['another site', { origin: 'https://evil.example' }, 403],
    ['a form', { 'content-type': 'text/plain' }, 415],
  ])('turns away %s before anything runs', async (_who, headers, status) => {
    const { access } = setUp()
    const answer = await said(await handleChat(post(CHAT, headers), access))
    expect(answer.status).toBe(status)
    expect(access.openKey).not.toHaveBeenCalled()
  })

  it('turns away a call that names no page of ours', async () => {
    const { access } = setUp()
    const request = post(CHAT)
    request.headers.delete('origin')
    expect((await handleChat(request, access)).status).toBe(403)
  })

  it('asks for a sign-in when there is none', async () => {
    const { access } = setUp({ token: null })
    const answer = await said(await handleChat(post(CHAT), access))
    expect(answer).toEqual({
      status: 401,
      body: { error: 'Your session has ended. Sign in again.' },
    })
    expect(access.openKey).not.toHaveBeenCalled()
  })

  it('calls no provider and no tool for someone the API turns away', async () => {
    const { access, adapter } = setUp()
    access.openKey.mockRejectedValue(new AgentError('This account is not a Slashie admin.', 403))
    const answer = await said(await handleChat(post(CHAT), access))
    expect(answer).toEqual({
      status: 403,
      body: { error: 'This account is not a Slashie admin.' },
    })
    expect(adapter.ask).not.toHaveBeenCalled()
    expect(access.clientFor).not.toHaveBeenCalled()
  })

  it.each([
    ['not JSON', '{'],
    ['no key', { ...CHAT, keyId: '' }],
    ['a model with a space', { ...CHAT, model: 'a b' }],
    ['no messages', { ...CHAT, messages: [] }],
    ['a message of no known kind', { ...CHAT, messages: [{ role: 'system', text: 'x' }] }],
    ['a chat that ends with the model', {
      ...CHAT,
      messages: [
        ...CHAT.messages,
        { role: 'assistant', provider: 'OPENAI', raw: null, text: 'Hi', calls: [] },
      ],
    }],
    ['a result without its text', {
      ...CHAT,
      messages: [{ role: 'tools', results: [{ id: 'a', name: 'get_user' }] }],
    }],
  ])('refuses %s', async (_what, body) => {
    const { access } = setUp()
    expect((await handleChat(post(body), access)).status).toBe(400)
    expect(access.openKey).not.toHaveBeenCalled()
  })

  it('puts a provider’s error in plain words, without the key', async () => {
    const { access } = setUp({
      adapter: {
        ask: async () => {
          throw new Error(`boom ${RAW}`)
        },
      },
    })
    const answer = await said(await handleChat(post(CHAT), access))
    expect(answer).toEqual({
      status: 502,
      body: { error: 'Something went wrong. Try again.' },
    })
  })

  it('ends the provider’s work when the admin stops', async () => {
    const { access, adapter } = setUp()
    const stopping = new AbortController()
    const request = new Request(post(CHAT), { signal: stopping.signal })
    request.headers.set('host', 'admin.slashie.app')
    await handleChat(request, access)
    const signal = vi.mocked(adapter.ask).mock.calls[0]?.[0].signal
    expect(signal?.aborted).toBe(false)
    stopping.abort()
    expect(signal?.aborted).toBe(true)
  })
})

describe('POST /api/ai/confirm', () => {
  const call: ToolCall = {
    id: 'c1',
    name: 'set_user_disabled',
    args: { id: 'u1', disabled: true },
  }

  it('makes the one change the admin confirmed', async () => {
    const { access, graphql } = setUp()
    const answer = await said(await handleConfirm(post({ call }), access))
    expect(answer).toMatchObject({ status: 200, body: { result: { id: 'c1', isError: false } } })
    expect(graphql).toHaveBeenCalledTimes(1)
    expect(access.clientFor).toHaveBeenCalledWith('admin-jwt')
  })

  it('needs no AI key: the click is the admin’s, not the model’s', async () => {
    const { access } = setUp()
    await handleConfirm(post({ call }), access)
    expect(access.openKey).not.toHaveBeenCalled()
  })

  it.each([
    ['another site', { origin: 'https://evil.example' }, 403],
    ['a form', { 'content-type': 'application/x-www-form-urlencoded' }, 415],
  ])('turns away %s before anything runs', async (_who, headers, status) => {
    const { access, graphql } = setUp()
    expect((await handleConfirm(post({ call }, headers), access)).status).toBe(status)
    expect(graphql).not.toHaveBeenCalled()
  })

  it('asks for a sign-in when there is none', async () => {
    const { access, graphql } = setUp({ token: null })
    expect((await handleConfirm(post({ call }), access)).status).toBe(401)
    expect(graphql).not.toHaveBeenCalled()
  })

  it('refuses a call it cannot read', async () => {
    const { access } = setUp()
    for (const body of [{}, { call: { id: 'c1' } }, { call: { ...call, args: [] } }]) {
      expect((await handleConfirm(post(body), access)).status).toBe(400)
    }
  })
})

describe('GET /api/ai/models', () => {
  const get = (query: string) =>
    new Request(`https://admin.slashie.app/api/ai/models${query}`)

  it('lists what the chosen key can use', async () => {
    const { access, adapter } = setUp()
    const answer = await said(await handleModels(get('?key=k1'), access))
    expect(answer).toEqual({ status: 200, body: { models: [{ id: 'm1', label: 'Model 1' }] } })
    expect(access.openKey).toHaveBeenCalledWith('k1', 'admin-jwt')
    expect(adapter.models).toHaveBeenCalledWith(RAW, expect.any(AbortSignal))
  })

  it('needs a key id and a sign-in', async () => {
    expect((await handleModels(get(''), setUp().access)).status).toBe(400)
    expect((await handleModels(get('?key=k1'), setUp({ token: null }).access)).status).toBe(401)
  })
})
