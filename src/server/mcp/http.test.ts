import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { handleMcpHttp } from './http'
import type { AdminMcpClient } from './types'

const SECRET = 'mcp-test-secret'

const client: AdminMcpClient = {
  async graphql<T>() {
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

function post(
  body: unknown,
  headers: Record<string, string> = {},
  raw?: string,
) {
  return handleMcpHttp(
    new Request('https://admin.example/api/mcp', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${SECRET}`,
        ...headers,
      },
      body: raw ?? JSON.stringify(body),
    }),
    client,
  )
}

describe('handleMcpHttp', () => {
  const previous = process.env.ADMIN_MCP_TOKEN

  beforeEach(() => {
    process.env.ADMIN_MCP_TOKEN = SECRET
  })

  afterEach(() => {
    if (previous === undefined) delete process.env.ADMIN_MCP_TOKEN
    else process.env.ADMIN_MCP_TOKEN = previous
  })

  it('rejects every request when ADMIN_MCP_TOKEN is unset', async () => {
    delete process.env.ADMIN_MCP_TOKEN
    const response = await post(
      {},
      { authorization: 'Bearer presented-token' },
    )
    const text = await response.text()
    expect(response.status).toBe(503)
    expect(text).toContain('ADMIN_MCP_TOKEN is unset')
    expect(text).not.toContain('presented-token')
  })

  it('rejects a missing or wrong bearer without echoing it', async () => {
    const wrong = await post({}, { authorization: 'Bearer wrong-token' })
    expect(wrong.status).toBe(401)
    expect(await wrong.text()).not.toContain('wrong-token')

    const missing = await handleMcpHttp(
      new Request('https://admin.example/api/mcp', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: '{}',
      }),
      client,
    )
    expect(missing.status).toBe(401)
  })

  it('refuses browser Origin requests', async () => {
    const response = await post(
      { jsonrpc: '2.0', id: 1, method: 'ping' },
      { origin: 'https://evil.example' },
    )
    expect(response.status).toBe(403)
  })

  it('allows only POST', async () => {
    const response = await handleMcpHttp(
      new Request('https://admin.example/api/mcp', { method: 'GET' }),
      client,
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
