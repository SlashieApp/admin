import { LlmProvider } from '@codegen/schema'

import { anthropic } from './anthropic'
import { gemini, openrouter } from './chatCompletions'
import { openai, xai } from './openaiResponses'
import type { LlmAdapter } from './types'

/** A new provider is one adapter here and one name in the API's `LlmProvider`. */
export const LLM_ADAPTERS: Record<LlmProvider, LlmAdapter> = {
  [LlmProvider.Anthropic]: anthropic,
  [LlmProvider.Openai]: openai,
  [LlmProvider.GoogleGemini]: gemini,
  [LlmProvider.Xai]: xai,
  [LlmProvider.Openrouter]: openrouter,
}
