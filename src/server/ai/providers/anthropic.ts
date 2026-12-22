import Anthropic from '@anthropic-ai/sdk'
import { LlmProvider } from '@codegen/schema'

import type { AssistantMessage, ChatMessage, ChatStop } from '@/lib/ai/chat'

import {
  CLIENT_OPTIONS,
  halfAnswer,
  MAX_OUTPUT_TOKENS,
  userText,
  type LlmAdapter,
} from './types'

const PROVIDER = LlmProvider.Anthropic

/** The address is written here so that no server setting can send a key elsewhere. */
function clientFor(key: string): Anthropic {
  return new Anthropic({
    ...CLIENT_OPTIONS,
    apiKey: key,
    baseURL: 'https://api.anthropic.com',
  })
}

/**
 * Claude, through the Messages API. Thinking, sampling and a forced tool are
 * left to the model: some models refuse a request that sets them, and the
 * admin may pick any model the key can use.
 */
export const anthropic: LlmAdapter = {
  async ask({ key, model, system, tools, messages, signal }) {
    const answer = await clientFor(key).messages.create(
      {
        model,
        max_tokens: MAX_OUTPUT_TOKENS,
        system,
        tools: tools.map((tool) => ({
          name: tool.name,
          description: tool.description,
          input_schema: tool.inputSchema as Anthropic.Tool.InputSchema,
        })),
        messages: messages.flatMap(toMessage),
        cache_control: { type: 'ephemeral' },
      },
      { signal },
    )
    const text = answer.content
      .flatMap((block) => (block.type === 'text' ? [block.text] : []))
      .join('\n\n')
    const stop = stopOf(answer.stop_reason)
    if (stop === 'cut-off' || stop === 'refused') {
      return { stop, message: halfAnswer(PROVIDER, text) }
    }
    return {
      stop,
      message: {
        role: 'assistant',
        provider: PROVIDER,
        raw: answer.content,
        text,
        calls: answer.content.flatMap((block) =>
          block.type === 'tool_use'
            ? [{ id: block.id, name: block.name, args: block.input as Record<string, unknown> }]
            : [],
        ),
      },
    }
  },

  async models(key, signal) {
    const page = await clientFor(key).models.list({ limit: 100 }, { signal })
    return page.data
      .filter((model) => model.lifecycle !== 'retired')
      .map((model) => ({ id: model.id, label: model.display_name }))
  },
}

/** A reason this code does not know counts as cut off, so no tool runs after it. */
function stopOf(reason: string | null): ChatStop {
  switch (reason) {
    case 'tool_use':
      return 'tools'
    case 'end_turn':
    case 'stop_sequence':
      return 'done'
    case 'refusal':
      return 'refused'
    default:
      return 'cut-off'
  }
}

function toMessage(message: ChatMessage): Anthropic.MessageParam[] {
  switch (message.role) {
    case 'user':
      return [{ role: 'user', content: userText(message) }]
    case 'assistant': {
      const content = toContent(message)
      return content.length > 0 ? [{ role: 'assistant', content }] : []
    }
    case 'tools':
      return [
        {
          role: 'user',
          content: message.results.map((result) => ({
            type: 'tool_result' as const,
            tool_use_id: safeId(result.id),
            content: result.text,
            ...(result.isError ? { is_error: true } : {}),
          })),
        },
      ]
  }
}

function toContent(message: AssistantMessage): Anthropic.ContentBlockParam[] {
  if (message.provider === PROVIDER && message.raw) {
    return message.raw as Anthropic.ContentBlockParam[]
  }
  return [
    ...(message.text ? [{ type: 'text' as const, text: message.text }] : []),
    ...message.calls.map((call) => ({
      type: 'tool_use' as const,
      id: safeId(call.id),
      name: call.name,
      input: call.args,
    })),
  ]
}

/** Claude takes letters, digits, `_` and `-` in an id. Its own always fit. */
function safeId(id: string): string {
  return id.replace(/[^\w-]/g, '_')
}
