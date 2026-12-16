import { toolList, callTool, INSTRUCTIONS, ProtocolError } from './tools'
import { presentedAiKey } from './auth'
import type { AdminMcpAccess, AdminMcpClient } from './types'

/** Protocol versions this server answers, newest first. */
export const MCP_VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26'] as const

const MAX_BODY = 64 * 1024

/**
 * Streamable HTTP for a serverless host: one JSON-RPC message in, one JSON
 * object out, no session and no event stream. A browser `Origin` is refused
 * so a page cannot call this with a key it holds.
 *
 * Every request needs an AI key made on the AI keys page (FE-658), sent as
 * `Authorization: Bearer <key>`. Apollo checks it on every request, so a
 * revoked key is refused from its next one. A missing, wrong or revoked key
 * gets the same 401.
 */
export async function handleMcpHttp(
  request: Request,
  access: AdminMcpAccess,
): Promise<Response> {
  if (request.method !== 'POST') {
    return json({ error: 'POST MCP requests here.' }, 405, { allow: 'POST' })
  }
  if (request.headers.has('origin')) {
    return json(
      { error: "Browsers may not call Slashie's admin MCP." },
      403,
    )
  }
  const key = presentedAiKey(request.headers.get('authorization'))
  if (!key) return json({ error: 'Unauthorized.' }, 401)
  const check = await access.checkKey(key)
  if (check === 'refused') return json({ error: 'Unauthorized.' }, 401)
  if (check !== 'ok') {
    return json({ error: 'The key could not be checked. Try again.' }, 503)
  }
  const client = access.clientFor(key)

  const version = request.headers.get('mcp-protocol-version')
  if (version && !MCP_VERSIONS.includes(version as (typeof MCP_VERSIONS)[number])) {
    return rpcError(
      null,
      -32600,
      `Unsupported MCP-Protocol-Version ${version}.`,
      400,
    )
  }

  const accept = request.headers.get('accept')
  if (accept && !accept.includes('application/json') && !accept.includes('*/*')) {
    return json({ error: 'This server answers with application/json.' }, 406)
  }

  const contentType = request.headers.get('content-type') ?? ''
  if (!contentType.toLowerCase().includes('application/json')) {
    return json({ error: 'Content-Type must be application/json.' }, 415)
  }

  const declared = Number(request.headers.get('content-length') ?? '')
  if (Number.isFinite(declared) && declared > MAX_BODY) {
    return rpcError(null, -32600, 'The request is too large.', 413)
  }
  const raw = await request.text()
  if (Buffer.byteLength(raw) > MAX_BODY) {
    return rpcError(null, -32600, 'The request is too large.', 413)
  }

  let message: unknown
  try {
    message = JSON.parse(raw) as unknown
  } catch {
    return rpcError(null, -32700, 'Not JSON.', 400)
  }

  const reply = await answer(client, message)
  if (reply.kind === 'accepted') {
    return new Response(null, {
      status: 202,
      headers: { 'cache-control': 'no-store' },
    })
  }
  if (reply.kind === 'bad') {
    return rpcError(null, reply.code, reply.message, 400)
  }
  return json(reply.body, 200)
}

type Reply =
  | { kind: 'accepted' }
  | { kind: 'bad'; code: number; message: string }
  | { kind: 'json'; body: unknown }

async function answer(client: AdminMcpClient, message: unknown): Promise<Reply> {
  if (typeof message !== 'object' || message === null || Array.isArray(message)) {
    return {
      kind: 'bad',
      code: -32600,
      message: 'Send one JSON-RPC message, not a batch.',
    }
  }
  const record = message as Record<string, unknown>
  if (record.jsonrpc !== '2.0') {
    return { kind: 'bad', code: -32600, message: 'Not a JSON-RPC 2.0 message.' }
  }
  if (typeof record.method !== 'string') {
    if ('result' in record || 'error' in record) return { kind: 'accepted' }
    return { kind: 'bad', code: -32600, message: 'No method.' }
  }
  if (!('id' in record)) return { kind: 'accepted' }
  const id = record.id
  if (typeof id !== 'string' && (typeof id !== 'number' || !Number.isInteger(id))) {
    return {
      kind: 'bad',
      code: -32600,
      message: 'The id must be a string or a whole number.',
    }
  }

  try {
    const result = await dispatch(client, record.method, record.params)
    return { kind: 'json', body: { jsonrpc: '2.0', id, result } }
  } catch (error) {
    if (error instanceof ProtocolError) {
      return {
        kind: 'json',
        body: {
          jsonrpc: '2.0',
          id,
          error: { code: error.code, message: error.message },
        },
      }
    }
    return {
      kind: 'json',
      body: {
        jsonrpc: '2.0',
        id,
        error: { code: -32603, message: 'Something went wrong' },
      },
    }
  }
}

async function dispatch(
  client: AdminMcpClient,
  method: string,
  params: unknown,
): Promise<unknown> {
  switch (method) {
    case 'initialize':
      return initialize(params)
    case 'ping':
      return {}
    case 'tools/list':
      return { tools: toolList() }
    case 'tools/call':
      return callNamedTool(client, params)
    default:
      throw new ProtocolError(
        -32601,
        `Slashie's admin MCP has no method ${method}.`,
      )
  }
}

function initialize(params: unknown) {
  let asked: string | undefined
  if (typeof params === 'object' && params !== null && !Array.isArray(params)) {
    const version = (params as Record<string, unknown>).protocolVersion
    if (typeof version === 'string') asked = version
  }
  const protocolVersion =
    asked && MCP_VERSIONS.includes(asked as (typeof MCP_VERSIONS)[number])
      ? asked
      : MCP_VERSIONS[0]
  return {
    protocolVersion,
    capabilities: { tools: { listChanged: false } },
    serverInfo: {
      name: 'slashie-admin',
      title: 'Slashie admin',
      version: '0.1.0',
    },
    instructions: INSTRUCTIONS,
  }
}

async function callNamedTool(client: AdminMcpClient, params: unknown) {
  if (typeof params !== 'object' || params === null || Array.isArray(params)) {
    throw new ProtocolError(-32602, 'tools/call needs a tool name.')
  }
  const record = params as Record<string, unknown>
  if (typeof record.name !== 'string' || !record.name) {
    throw new ProtocolError(-32602, 'tools/call needs a tool name.')
  }
  const args =
    record.arguments === undefined || record.arguments === null
      ? {}
      : record.arguments
  return callTool(client, record.name, args)
}

function json(
  body: unknown,
  status: number,
  extra?: Record<string, string>,
): Response {
  const headers = new Headers({
    'content-type': 'application/json',
    'cache-control': 'no-store',
  })
  for (const [key, value] of Object.entries(extra ?? {})) headers.set(key, value)
  return new Response(JSON.stringify(body), { status, headers })
}

function rpcError(
  id: string | number | null,
  code: number,
  message: string,
  status: number,
): Response {
  return json({ jsonrpc: '2.0', id, error: { code, message } }, status)
}
