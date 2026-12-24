import { readFileSync } from 'node:fs'
import vm from 'node:vm'

import { describe, expect, it, vi } from 'vitest'

const source = readFileSync('public/sw.js', 'utf8')

type Listener = (event: unknown) => void

/** Runs `public/sw.js` with a network that answers with `network`. */
function startWorker(network: () => Promise<Response>) {
  const listeners = new Map<string, Listener>()
  const fetched = vi.fn(network)
  vm.runInNewContext(source, {
    self: {
      addEventListener: (type: string, run: Listener) =>
        listeners.set(type, run),
    },
    fetch: fetched,
    Response,
  })

  /** What the worker answers, or null when it leaves the request alone. */
  async function ask(mode: string, url: string): Promise<Response | null> {
    let answer: Promise<Response> | null = null
    listeners.get('fetch')?.({
      request: { mode, url },
      respondWith: (response: Promise<Response>) => {
        answer = response
      },
    })
    return answer
  }

  return { ask, fetched }
}

const PAGE = 'https://admin.example/tasks?q=tap'
const noConnection = () => Promise.reject(new TypeError('Failed to fetch'))

describe('the worker of the installed app', () => {
  it('leaves what the panel asks alone, with or without a connection', async () => {
    const { ask, fetched } = startWorker(noConnection)
    for (const mode of ['cors', 'same-origin', 'no-cors']) {
      expect(await ask(mode, 'https://api.example/graphql')).toBeNull()
    }
    expect(fetched).not.toHaveBeenCalled()
  })

  it('shows a page as the server sends it, faults included', async () => {
    const sent = new Response('broken', { status: 500 })
    const { ask } = startWorker(() => Promise.resolve(sent))
    expect(await ask('navigate', PAGE)).toBe(sent)
  })

  it('says "You are offline", with Try again, and nothing else', async () => {
    const { ask } = startWorker(noConnection)
    const answer = await ask('navigate', PAGE)
    const html = (await answer?.text()) ?? ''
    const words = html
      .slice(html.indexOf('<body>'))
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
    expect(words).toBe('You are offline Try again')
    // The empty link opens the address that was asked for.
    expect(html).toContain('<a href="">Try again</a>')
    expect(answer?.headers.get('cache-control')).toBe('no-store')
  })

  it('stores nothing', () => {
    const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')
    expect(code).not.toMatch(/caches|indexedDB|localStorage/)
  })
})
