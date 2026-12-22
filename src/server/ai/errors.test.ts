import { LlmProvider } from '@codegen/schema'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { providerError } from './errors'
import { LLM_ADAPTERS } from './providers'
import { fakeProvider } from './providers/fakeProvider.testing'
import { ProviderAnswerError } from './providers/types'

const KEY = 'sk-made-up-key-for-tests'

/** What the admin reads when the provider answers this way, through the real client. */
async function wordsFor(
  provider: LlmProvider,
  answer: { status: number; body: unknown } | Error,
) {
  fakeProvider(answer)
  const failure = await LLM_ADAPTERS[provider]
    .ask({
      key: KEY,
      model: 'm',
      system: 's',
      tools: [],
      messages: [{ role: 'user', text: 'Hi' }],
    })
    .then(
      () => null,
      (error: unknown) => error,
    )
  return providerError(failure, provider, KEY)
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('what the admin reads when a provider says no', () => {
  it.each([
    [401, 'did not accept this key'],
    [402, 'no credit left'],
    [403, 'does not let this key use this model'],
    [404, 'does not have this model'],
    [413, 'Start a new chat'],
    [429, 'too many requests'],
    [500, 'busy or down'],
    [529, 'busy or down'],
  ])('puts a %i in plain words, for either client', async (status, words) => {
    const anthropic = await wordsFor(LlmProvider.Anthropic, {
      status,
      body: { type: 'error', error: { type: 'some_error', message: 'Technical words' } },
    })
    expect(anthropic.message).toContain(words)
    expect(anthropic.message).not.toContain('Technical words')
    const openai = await wordsFor(LlmProvider.Openai, {
      status,
      body: { error: { message: 'Technical words', type: 'x', code: null } },
    })
    expect(openai.message).toContain(words)
    expect(openai.message).not.toContain('Technical words')
  })

  it('names the provider', async () => {
    const error = await wordsFor(LlmProvider.Xai, { status: 401, body: {} })
    expect(error.message).toMatch(/^xAI \(Grok\) did not accept this key/)
  })

  it('tells an empty account from a busy one', async () => {
    const error = await wordsFor(LlmProvider.Openai, {
      status: 429,
      body: { error: { message: 'x', type: 'insufficient_quota', code: 'insufficient_quota' } },
    })
    expect(error.message).toContain('no credit left')
  })

  it('passes on the provider’s own words when only they explain it, without the key', async () => {
    const error = await wordsFor(LlmProvider.Openai, {
      status: 400,
      body: { error: { message: `The key ${KEY} cannot use this model with tools.` } },
    })
    expect(error.message).toContain('cannot use this model with tools')
    expect(error.message).not.toContain(KEY)
  })

  it('reads Gemini’s errors, which come as a list', async () => {
    const error = await wordsFor(LlmProvider.GoogleGemini, {
      status: 400,
      body: [{ error: { code: 400, message: 'API key not valid.', status: 'INVALID_ARGUMENT' } }],
    })
    expect(error.message).toContain('API key not valid.')
  })

  it('cuts very long words', async () => {
    const error = await wordsFor(LlmProvider.Openai, {
      status: 400,
      body: { error: { message: 'x'.repeat(5000) } },
    })
    expect(error.message.length).toBeLessThan(500)
  })

  it('says when the provider cannot be reached', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout'] })
    const asked = wordsFor(LlmProvider.Anthropic, new TypeError('fetch failed'))
    await vi.runAllTimersAsync()
    expect((await asked).message).toContain('could not be reached')
  })

  it('says when the time ran out', () => {
    const late = new DOMException('The operation timed out.', 'TimeoutError')
    const error = providerError(late, LlmProvider.Openai, KEY)
    expect(error.message).toContain('took too long')
    expect(error.status).toBe(504)
  })

  it('passes on an error that came inside a normal answer', () => {
    const error = providerError(
      new ProviderAnswerError('Upstream is down.'),
      LlmProvider.Openrouter,
      KEY,
    )
    expect(error.message).toContain('Upstream is down.')
  })

  it('never shows a failure of this server’s own', () => {
    const error = providerError(
      new TypeError(`Cannot read properties of undefined (${KEY})`),
      LlmProvider.Openai,
      KEY,
    )
    expect(error.message).toBe('Something went wrong. Try again.')
  })
})
