import { LlmProvider } from '@codegen/schema'

/** What each AI provider is called in the panel, in the order it is offered. */
export const PROVIDER_LABELS: Record<LlmProvider, string> = {
  [LlmProvider.Anthropic]: 'Anthropic (Claude)',
  [LlmProvider.Openai]: 'OpenAI (GPT)',
  [LlmProvider.GoogleGemini]: 'Google Gemini',
  [LlmProvider.Xai]: 'xAI (Grok)',
  [LlmProvider.Openrouter]: 'OpenRouter',
}

export const PROVIDERS = Object.keys(PROVIDER_LABELS) as LlmProvider[]
