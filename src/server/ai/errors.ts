import Anthropic from '@anthropic-ai/sdk'
import type { LlmProvider } from '@codegen/schema'
import OpenAI from 'openai'

import { PROVIDER_LABELS } from '@/lib/ai/providers'

import { ProviderAnswerError } from './providers/types'

/** Something the admin should read, and the status the route answers with. */
export class AgentError extends Error {
  override name = 'AgentError'

  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message)
  }
}

const SOMETHING_WRONG = 'Something went wrong. Try again.'

/** The longest part of a provider's own words that is passed on. */
const WORDS_MAX = 300

const NO_CREDIT = new Set(['insufficient_quota', 'billing_error'])

/** What a failed call to a provider means, in words an admin can act on. */
export function providerError(
  error: unknown,
  provider: LlmProvider,
  key: string,
): AgentError {
  const name = PROVIDER_LABELS[provider]
  if (isTimeout(error)) {
    return new AgentError(
      `${name} took too long to answer. Try again, or pick a faster model.`,
      504,
    )
  }
  if (
    error instanceof Anthropic.APIConnectionError ||
    error instanceof OpenAI.APIConnectionError
  ) {
    return new AgentError(`${name} could not be reached. Try again in a minute.`, 502)
  }
  if (error instanceof Anthropic.APIError || error instanceof OpenAI.APIError) {
    return new AgentError(wordsForStatus(name, error, key), 502)
  }
  if (error instanceof ProviderAnswerError) {
    return new AgentError(theirWords(name, error.message, key), 502)
  }
  return new AgentError(SOMETHING_WRONG, 502)
}

function wordsForStatus(
  name: string,
  error: { status?: number; type?: string | null; error?: unknown },
  key: string,
): string {
  const { status } = error
  if (status === 402 || NO_CREDIT.has(error.type ?? '')) {
    return `The ${name} account has no credit left. Top it up there, or pick another key.`
  }
  switch (status) {
    case 401:
      return `${name} did not accept this key. It may have been deleted there, or copied wrong. Replace it under Provider keys.`
    case 403:
      return `${name} does not let this key use this model. Pick another model, or check what the key may do in your ${name} account.`
    case 404:
      return `${name} does not have this model for this key. Pick another model.`
    case 413:
      return 'This chat has grown too long for the model. Start a new chat.'
    case 429:
      return `${name} is getting too many requests from this key. Wait a minute and try again.`
  }
  if (status !== undefined && status >= 500) {
    return `${name} is busy or down right now. Try again in a minute.`
  }
  return theirWords(name, messageIn(error.error), key)
}

/** Only for an answer that nothing but the provider's own words can explain. */
function theirWords(name: string, words: string, key: string): string {
  const safe = words.replaceAll(key, '[key]').trim()
  const short = safe.length > WORDS_MAX ? `${safe.slice(0, WORDS_MAX)}…` : safe
  return short
    ? `${name} refused the request. It said: ${short}`
    : `${name} refused the request.`
}

/** Anthropic keeps the whole body, `{ error: { message } }`. OpenAI's client keeps the inside. */
function messageIn(body: unknown): string {
  const outer = body as { message?: unknown; error?: { message?: unknown } } | undefined
  const message = outer?.error?.message ?? outer?.message
  return typeof message === 'string' ? message : ''
}

function isTimeout(error: unknown): boolean {
  return (
    error instanceof Anthropic.APIConnectionTimeoutError ||
    error instanceof OpenAI.APIConnectionTimeoutError ||
    // Our own time limit ended the call.
    error instanceof Anthropic.APIUserAbortError ||
    error instanceof OpenAI.APIUserAbortError ||
    (error instanceof DOMException && error.name === 'TimeoutError')
  )
}
