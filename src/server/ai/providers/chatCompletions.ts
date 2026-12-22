import { LlmProvider } from '@codegen/schema'
import type OpenAI from 'openai'

import type { AssistantMessage, ChatMessage, ModelChoice } from '@/lib/ai/chat'
import type { AgentTool } from '@/server/ai/agentTools'

import { NOT_A_CHAT_MODEL, openaiClient, resultText } from './openaiResponses'
import {
  callFromJson,
  halfAnswer,
  MAX_OUTPUT_TOKENS,
  ProviderAnswerError,
  userText,
  type LlmAdapter,
} from './types'

type Param = OpenAI.Chat.ChatCompletionMessageParam
type Choice = OpenAI.Chat.ChatCompletion.Choice

/**
 * Chat Completions, the format Gemini and OpenRouter both offer. The model's
 * message goes back exactly as it came: Gemini signs each tool call, and
 * OpenRouter's models keep their reasoning in it.
 */
function chatAdapter(
  provider: LlmProvider,
  baseURL: string,
  models: LlmAdapter['models'],
): LlmAdapter {
  return {
    models,
    async ask({ key, model, system, tools, messages, signal }) {
      const answer = await openaiClient(key, baseURL).chat.completions.create(
        {
          model,
          max_completion_tokens: MAX_OUTPUT_TOKENS,
          messages: [
            { role: 'system', content: system },
            ...messages.flatMap((message) => toParams(provider, message)),
          ],
          tools: tools.map(toFunction),
        },
        { signal },
      )
      const choice = firstChoice(answer)
      const text = choice.message.content ?? ''
      if (choice.finish_reason === 'content_filter' || choice.message.refusal) {
        return {
          stop: 'refused',
          message: halfAnswer(provider, text || (choice.message.refusal ?? '')),
        }
      }
      if (choice.finish_reason === 'length') {
        return { stop: 'cut-off', message: halfAnswer(provider, text) }
      }
      // Some of the models behind these say `stop` and still ask for a tool.
      const asked = (choice.message.tool_calls ?? []).map((call, index) =>
        call.id ? call : { ...call, id: `call_${index + 1}` },
      )
      const calls = asked.flatMap((call) =>
        call.type === 'function'
          ? [callFromJson(call.id, call.function.name, call.function.arguments)]
          : [],
      )
      return {
        stop: calls.length > 0 ? 'tools' : 'done',
        message: {
          role: 'assistant',
          provider,
          raw: asked.length > 0 ? { ...choice.message, tool_calls: asked } : choice.message,
          text,
          calls,
        },
      }
    },
  }
}

const GEMINI = 'https://generativelanguage.googleapis.com/v1beta/openai/'
const OPENROUTER = 'https://openrouter.ai/api/v1'

export const gemini = chatAdapter(LlmProvider.GoogleGemini, GEMINI, async (key, signal) => {
  const page = await openaiClient(key, GEMINI).models.list({ signal })
  return page.data
    .map((model) => model.id.replace(/^models\//, ''))
    .filter((id) => id.startsWith('gemini-') && !NOT_A_CHAT_MODEL.test(id))
    .map((id) => ({ id, label: id }))
})

export const openrouter = chatAdapter(
  LlmProvider.Openrouter,
  OPENROUTER,
  async (key, signal): Promise<ModelChoice[]> => {
    const page = await openaiClient(key, OPENROUTER).models.list({
      query: { supported_parameters: 'tools' },
      signal,
    })
    return page.data.map((model) => ({
      id: model.id,
      label: (model as { name?: string }).name || model.id,
    }))
  },
)

/** OpenRouter answers 200 and puts an error inside, whole or in one choice. */
function firstChoice(answer: OpenAI.Chat.ChatCompletion): Choice {
  type Failed = { error?: { message?: string } }
  const choice = answer.choices?.[0]
  const error = (choice as Failed | undefined)?.error ?? (answer as Failed).error
  if (!choice || error || (choice.finish_reason as string) === 'error') {
    throw new ProviderAnswerError(error?.message ?? 'The answer was empty.')
  }
  return choice
}

function toParams(provider: LlmProvider, message: ChatMessage): Param[] {
  switch (message.role) {
    case 'user':
      return [{ role: 'user', content: userText(message) }]
    case 'assistant':
      return fromAssistant(provider, message)
    case 'tools':
      return message.results.map((result) => ({
        role: 'tool',
        tool_call_id: result.id,
        content: resultText(result),
      }))
  }
}

function fromAssistant(provider: LlmProvider, message: AssistantMessage): Param[] {
  if (message.provider === provider && message.raw) return [message.raw as Param]
  if (!message.text && message.calls.length === 0) return []
  return [
    {
      role: 'assistant',
      content: message.text || null,
      ...(message.calls.length > 0
        ? {
            tool_calls: message.calls.map((call) => ({
              id: call.id,
              type: 'function' as const,
              function: { name: call.name, arguments: JSON.stringify(call.args) },
            })),
          }
        : {}),
    },
  ]
}

function toFunction(tool: AgentTool): OpenAI.Chat.ChatCompletionTool {
  const hasArguments =
    Object.keys((tool.inputSchema.properties as object | undefined) ?? {}).length > 0
  return {
    type: 'function',
    function: {
      name: tool.name,
      description: tool.description,
      ...(hasArguments ? { parameters: plainSchema(tool.inputSchema) } : {}),
    },
  }
}

const NOT_EVERYWHERE = new Set(['additionalProperties', 'uniqueItems', 'exclusiveMinimum'])

/**
 * The schema with only the parts every model takes. The tools check their
 * arguments themselves, so nothing gets looser by leaving the rest out.
 */
function plainSchema(schema: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(schema).flatMap(([key, value]) => {
      if (NOT_EVERYWHERE.has(key)) return []
      if (key === 'required' && Array.isArray(value) && value.length === 0) return []
      if (key === 'properties') {
        const properties = value as Record<string, Record<string, unknown>>
        return [
          [
            key,
            Object.fromEntries(
              Object.entries(properties).map(([name, inner]) => [name, plainSchema(inner)]),
            ),
          ],
        ]
      }
      if (key === 'items') return [[key, plainSchema(value as Record<string, unknown>)]]
      return [[key, value]]
    }),
  )
}
