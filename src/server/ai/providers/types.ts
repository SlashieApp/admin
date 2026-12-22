import type {
  AssistantMessage,
  ChatMessage,
  ChatStop,
  ModelChoice,
  ToolCall,
  UserMessage,
} from '@/lib/ai/chat'
import type { AgentTool } from '@/server/ai/agentTools'

export type AskInput = {
  key: string
  model: string
  system: string
  tools: AgentTool[]
  messages: ChatMessage[]
  /** Ends the call: the admin pressed Stop, or the time ran out. */
  signal?: AbortSignal
}

/**
 * One AI provider (BE-174). It turns the chat into the provider's own format
 * and its answer back. The rest of the agent knows nothing about providers.
 */
export type LlmAdapter = {
  /** One answer. Never runs a tool. */
  ask(input: AskInput): Promise<{ message: AssistantMessage; stop: ChatStop }>
  /** The chat models this key can use. */
  models(key: string, signal?: AbortSignal): Promise<ModelChoice[]>
}

/** The most a model may write in one answer, its thinking included. */
export const MAX_OUTPUT_TOKENS = 16_000

/**
 * The same for every provider's client. One more try after a busy signal, and
 * nothing written to the server's log, whatever its settings say.
 */
export const CLIENT_OPTIONS = {
  maxRetries: 1,
  timeout: 270_000,
  logLevel: 'off',
} as const

/** The provider answered, and the answer is an error in its own words. */
export class ProviderAnswerError extends Error {
  override name = 'ProviderAnswerError'
}

export function userText(message: UserMessage): string {
  return message.context ? `${message.text}\n\n(${message.context})` : message.text
}

/** An answer that stopped half way: its text is kept, its tools never run. */
export function halfAnswer(
  provider: AssistantMessage['provider'],
  text: string,
): AssistantMessage {
  return { role: 'assistant', provider, raw: null, text, calls: [] }
}

/** A tool call whose arguments came as JSON text. */
export function callFromJson(id: string, name: string, json: string): ToolCall {
  try {
    const args: unknown = JSON.parse(json || '{}')
    if (typeof args === 'object' && args !== null && !Array.isArray(args)) {
      return { id, name, args: args as Record<string, unknown> }
    }
  } catch {
    // Said below.
  }
  return {
    id,
    name,
    args: {},
    problem: 'The arguments could not be read. Send them again as one JSON object.',
  }
}
