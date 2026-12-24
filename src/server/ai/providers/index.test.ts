import type { LlmProvider } from '@codegen/schema'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { ChatMessage } from '@/lib/ai/chat'

import { fakeProvider } from './fakeProvider.testing'
import { LLM_ADAPTERS } from './index'

afterEach(() => vi.unstubAllGlobals())

describe('every provider', () => {
  it.each(Object.keys(LLM_ADAPTERS) as LlmProvider[])(
    '%s is not sent what is only there for the admin to read',
    async (provider) => {
      const messages: ChatMessage[] = [
        { role: 'user', text: 'Look into the user with id u1.', label: 'Look into Wren' },
        {
          role: 'assistant',
          provider,
          raw: null,
          text: 'One change.',
          calls: [{ id: 'c1', name: 'set_user_disabled', args: { id: 'u1', disabled: true } }],
        },
        {
          role: 'tools',
          results: [
            {
              id: 'c1',
              name: 'set_user_disabled',
              text: '{"ok":true}',
              isError: false,
              words: 'Wren is disabled.',
              targets: [{ label: 'Wren, wren@example.test', href: '/users/u1' }],
            },
          ],
        },
      ]
      const sent = fakeProvider({ status: 400, body: { error: { message: 'No.' } } })
      await expect(
        LLM_ADAPTERS[provider].ask({
          key: 'made-up-for-tests',
          model: 'm',
          system: 'Be brief.',
          tools: [],
          messages,
        }),
      ).rejects.toThrow()
      const body = JSON.stringify(sent[0]?.body)
      expect(body).toContain('Look into the user with id u1.')
      expect(body).toContain('One change.')
      expect(body).toContain('ok')
      expect(body).not.toMatch(/wren/i)
    },
  )
})
