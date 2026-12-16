import { beforeEach, describe, expect, it } from 'vitest'

import { handleMcpHttp } from './http'
import type { AdminMcpAccess, AdminMcpClient, AiKeyCheck } from './types'

const KEY = 'slashie_ak_working-key-for-tests'
const REVOKED = 'slashie_ak_revoked-key-for-tests'

const client: AdminMcpClient = {
  async graphql<T>() {
    return {} as T
  },
  async publicGraphql<T>() {
    return {} as T
  },
  async dashboardProduct() {
    return { configured: false, totals: [], dau: [] }
  },
  async personAnalytics() {
    return { configured: false, events: [], counts: [] }
  },
  async taskAnalytics() {
    return { configured: false, events: [], counts: [] }
  },
}

/** Stands in for Apollo: one working key, everything else refused. */
let checked: string[] = []
let clientKeys: string[] = []
let answer: (key: string) => AiKeyCheck = (key) =>
  key === KEY ? 'ok' : 'refused'

const access: AdminMcpAccess = {
  async checkKey(key) {
    checked.push(key)
    return answer(key)
  },
  clientFor(key) {
    clientKeys.push(key)
    return client
  },
}

function post(
  body: unknown,
  headers: Record<string, string> = {},
  raw?: string,
  url = 'https://admin.example/api/mcp',
) {
  return handleMcpHttp(
    new Request(url, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${KEY}`,
        ...headers,
      },
      body: raw ?? JSON.stringify(body),
    }),
    access,
  )
}

const PING = { jsonrpc: '2.0', id: 1, method: 'ping' }

describe('handleMcpHttp', () => {
  beforeEach(() => {
    checked = []
    clientKeys = []
    answer = (key) => (key === KEY ? 'ok' : 'refused')
  })

  it('lets a working AI key in and gives the tools that same key', async () => {
    const response = await post(PING)
    expect(response.status).toBe(200)
    expect(checked).toEqual([KEY])
    expect(clientKeys).toEqual([KEY])
  })

  it('refuses a missing, wrong or revoked key the same way, without echoing it', async () => {
    const wrong = await post(PING, {
      authorization: 'Bearer slashie_ak_wrong-key',
    })
    const revoked = await post(PING, { authorization: `Bearer ${REVOKED}` })
    const missing = await handleMcpHttp(
      new Request('https://admin.example/api/mcp', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(PING),
      }),
      access,
    )

    const bodies = await Promise.all(
      [wrong, revoked, missing].map((response) => response.text()),
    )
    for (const response of [wrong, revoked, missing]) {
      expect(response.status).toBe(401)
    }
    expect(new Set(bodies).size).toBe(1)
    expect(bodies[0]).not.toContain('slashie_ak_')
    // No client is ever built for a key that was not let in.
    expect(clientKeys).toEqual([])
  })

  it('does not send anything that is not shaped like an AI key to be checked', async () => {
    for (const authorization of [
      'Bearer some-other-token',
      'Bearer slashie_ak_',
      'Basic c2xhc2hpZV9ha18=',
      KEY,
    ]) {
      const response = await post(PING, { authorization })
      expect(response.status).toBe(401)
    }
    expect(checked).toEqual([])
  })

  it('does not take a key from the address', async () => {
    for (const query of [`key=${KEY}`, `authorization=Bearer%20${KEY}`]) {
      const response = await handleMcpHttp(
        new Request(`https://admin.example/api/mcp?${query}`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(PING),
        }),
        access,
      )
      expect(response.status).toBe(401)
    }
    expect(checked).toEqual([])
  })

  it('runs nothing when the key cannot be checked', async () => {
    answer = () => 'unavailable'
    const response = await post({
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: { name: 'ops_summary', arguments: {} },
    })
    expect(response.status).toBe(503)
    expect(await response.text()).not.toContain('slashie_ak_')
    expect(clientKeys).toEqual([])
  })

  it('checks the key again on every request, so a revoke takes effect at once', async () => {
    expect((await post(PING)).status).toBe(200)
    answer = () => 'refused'
    expect((await post(PING)).status).toBe(401)
    expect(checked).toEqual([KEY, KEY])
  })

  it('refuses browser Origin requests', async () => {
    const response = await post(
      { jsonrpc: '2.0', id: 1, method: 'ping' },
      { origin: 'https://evil.example' },
    )
    expect(response.status).toBe(403)
    expect(checked).toEqual([])
  })

  it('allows only POST', async () => {
    const response = await handleMcpHttp(
      new Request('https://admin.example/api/mcp', { method: 'GET' }),
      access,
    )
    expect(response.status).toBe(405)
    expect(response.headers.get('allow')).toBe('POST')
  })

  it('answers initialize with the client protocol version when it is known', async () => {
    const response = await post({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: { protocolVersion: '2025-03-26' },
    })
    expect(response.status).toBe(200)
    const body = (await response.json()) as {
      result: { protocolVersion: string; capabilities: { tools: unknown } }
    }
    expect(body.result.protocolVersion).toBe('2025-03-26')
    expect(body.result.capabilities.tools).toEqual({ listChanged: false })
  })

  it('lists tools and accepts a notification with no body', async () => {
    const listed = await post({ jsonrpc: '2.0', id: 'a', method: 'tools/list' })
    const body = (await listed.json()) as {
      result: { tools: Array<{ name: string; run?: unknown }> }
    }
    expect(body.result.tools.map((tool) => tool.name)).toContain(
      'set_user_disabled',
    )
    expect(body.result.tools.every((tool) => tool.run === undefined)).toBe(true)
    // The MCP never manages keys: that is for a signed-in admin on the page.
    expect(
      body.result.tools.filter((tool) => /key/i.test(tool.name)),
    ).toEqual([])

    const note = await post({
      jsonrpc: '2.0',
      method: 'notifications/initialized',
    })
    expect(note.status).toBe(202)
    expect(await note.text()).toBe('')
  })

  it('returns a protocol error for an unknown tool', async () => {
    const response = await post({
      jsonrpc: '2.0',
      id: 7,
      method: 'tools/call',
      params: { name: 'delete_user', arguments: {} },
    })
    const body = (await response.json()) as { error: { code: number } }
    expect(response.status).toBe(200)
    expect(body.error.code).toBe(-32602)
  })

  it('rejects batches, bad JSON, an unsupported protocol header, and a huge body', async () => {
    const batch = await post([{ jsonrpc: '2.0', id: 1, method: 'ping' }])
    expect(batch.status).toBe(400)

    const bad = await post(null, {}, 'not-json')
    const badBody = (await bad.json()) as { error: { code: number } }
    expect(bad.status).toBe(400)
    expect(badBody.error.code).toBe(-32700)

    const version = await post(
      { jsonrpc: '2.0', id: 1, method: 'ping' },
      { 'mcp-protocol-version': '1999-01-01' },
    )
    expect(version.status).toBe(400)

    const huge = await post(null, {}, 'x'.repeat(70_000))
    expect(huge.status).toBe(413)
  })
})
