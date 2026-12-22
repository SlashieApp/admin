import type { ChatReply, ChatRequest } from '@/lib/ai/chat'
import type { AdminMcpClient } from '@/server/mcp/types'

import { agentTools, describeWaiting, isChange, runRead } from './agentTools'
import { AGENT_PROMPT } from './prompt'
import type { LlmAdapter } from './providers/types'

/**
 * One step of the agent (BE-174): one answer from the model, and the lookups
 * it asked for. What changes something comes back as a card and is not run.
 * The browser asks for the next step, so the admin sees each one as it lands
 * and can stop between them.
 */
export async function agentStep({
  adapter,
  client,
  key,
  model,
  messages,
  signal,
}: Pick<ChatRequest, 'model' | 'messages'> & {
  adapter: LlmAdapter
  client: AdminMcpClient
  key: string
  signal?: AbortSignal
}): Promise<ChatReply> {
  const { message, stop } = await adapter.ask({
    key,
    model,
    system: AGENT_PROMPT,
    tools: agentTools(),
    messages,
    signal,
  })
  const changes = message.calls.filter(isChange)
  const others = message.calls.filter((call) => !isChange(call))
  const [results, waiting] = await Promise.all([
    Promise.all(others.map((call) => runRead(client, call))),
    Promise.all(changes.map((call) => describeWaiting(client, call))),
  ])
  return { message, results, waiting, stop }
}
