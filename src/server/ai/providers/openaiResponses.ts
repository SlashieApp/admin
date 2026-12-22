import { LlmProvider } from '@codegen/schema'
import OpenAI from 'openai'

import type { AssistantMessage, ChatMessage, ToolResult } from '@/lib/ai/chat'

import {
  callFromJson,
  CLIENT_OPTIONS,
  halfAnswer,
  MAX_OUTPUT_TOKENS,
  ProviderAnswerError,
  userText,
  type LlmAdapter,
} from './types'

type Input = OpenAI.Responses.ResponseInputItem

/** Models on the same list that cannot hold a chat. */
export const NOT_A_CHAT_MODEL =
  /embed|whisper|tts|audio|realtime|transcribe|voice|image|imagine|video|dall-e|sora|moderation|babbage|davinci|instruct/i

/** Nothing about the client comes from the server's settings, only from here. */
export function openaiClient(key: string, baseURL: string): OpenAI {
  return new OpenAI({
    ...CLIENT_OPTIONS,
    apiKey: key,
    baseURL,
    organization: null,
    project: null,
    adminAPIKey: null,
    webhookSecret: null,
    fetch: unlistErrors,
  })
}

/**
 * Gemini sends an error as a list of one, which the client reads as no error
 * text at all. It says things only it can say, such as that a key is not valid.
 */
async function unlistErrors(url: string | URL | Request, init?: RequestInit) {
  const response = await fetch(url, init)
  if (response.ok) return response
  const body: unknown = await response
    .clone()
    .json()
    .catch(() => null)
  if (!Array.isArray(body)) return response
  return new Response(JSON.stringify(body[0]), {
    status: response.status,
    headers: response.headers,
  })
}

/** What a model reads when a tool failed. These formats have no field for it. */
export function resultText(result: ToolResult): string {
  return result.isError ? `Error: ${result.text}` : result.text
}

/**
 * The Responses API, which OpenAI and xAI both have. Their newest models no
 * longer take tools through Chat Completions. `store: false`: the provider is
 * asked to keep nothing, so the whole chat goes along each time.
 */
function responsesAdapter(
  provider: LlmProvider,
  baseURL: string,
  extra: Partial<OpenAI.Responses.ResponseCreateParamsNonStreaming> = {},
): LlmAdapter {
  return {
    async ask({ key, model, system, tools, messages, signal }) {
      const answer = await openaiClient(key, baseURL).responses.create(
        {
          ...extra,
          model,
          store: false,
          max_output_tokens: MAX_OUTPUT_TOKENS,
          input: [
            { role: 'system', content: system },
            ...messages.flatMap((message) => toInput(provider, message)),
          ],
          tools: tools.map((tool) => ({
            type: 'function' as const,
            name: tool.name,
            description: tool.description,
            parameters: tool.inputSchema,
            // Strict would need every argument of every tool to be required.
            strict: false,
          })),
        },
        { signal },
      )
      if (answer.status === 'failed' || answer.status === 'cancelled') {
        throw new ProviderAnswerError(answer.error?.message ?? 'The answer failed.')
      }
      const { text, refused } = wordsOf(answer.output)
      if (refused || answer.incomplete_details?.reason === 'content_filter') {
        return { stop: 'refused', message: halfAnswer(provider, text) }
      }
      if (answer.status !== 'completed') {
        return { stop: 'cut-off', message: halfAnswer(provider, text) }
      }
      const calls = answer.output.flatMap((item) =>
        item.type === 'function_call'
          ? [callFromJson(item.call_id, item.name, item.arguments)]
          : [],
      )
      return {
        stop: calls.length > 0 ? 'tools' : 'done',
        message: { role: 'assistant', provider, raw: answer.output, text, calls },
      }
    },

    async models(key, signal) {
      const page = await openaiClient(key, baseURL).models.list({ signal })
      return page.data
        .filter((model) => !NOT_A_CHAT_MODEL.test(model.id))
        .sort((a, b) => b.created - a.created)
        .map((model) => ({ id: model.id, label: model.id }))
    },
  }
}

export const openai = responsesAdapter(LlmProvider.Openai, 'https://api.openai.com/v1')

export const xai = responsesAdapter(LlmProvider.Xai, 'https://api.x.ai/v1', {
  // OpenAI sends this by itself. xAI has to be asked.
  include: ['reasoning.encrypted_content'],
})

function wordsOf(output: OpenAI.Responses.ResponseOutputItem[]): {
  text: string
  refused: boolean
} {
  const parts = output.flatMap((item) => (item.type === 'message' ? item.content : []))
  return {
    text: parts
      .map((part) => (part.type === 'refusal' ? part.refusal : part.text))
      .filter(Boolean)
      .join('\n\n'),
    refused: parts.some((part) => part.type === 'refusal'),
  }
}

function toInput(provider: LlmProvider, message: ChatMessage): Input[] {
  switch (message.role) {
    case 'user':
      return [{ role: 'user', content: userText(message) }]
    case 'assistant':
      return fromAssistant(provider, message)
    case 'tools':
      return message.results.map((result) => ({
        type: 'function_call_output',
        call_id: result.id,
        output: resultText(result),
      }))
  }
}

function fromAssistant(provider: LlmProvider, message: AssistantMessage): Input[] {
  if (message.provider === provider && message.raw) return message.raw as Input[]
  return [
    ...(message.text ? [{ role: 'assistant' as const, content: message.text }] : []),
    ...message.calls.map((call) => ({
      type: 'function_call' as const,
      call_id: call.id,
      name: call.name,
      arguments: JSON.stringify(call.args),
    })),
  ]
}
