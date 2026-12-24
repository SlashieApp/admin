'use client'

import { useSyncExternalStore } from 'react'

/** Coming back to the panel asks again when the last time was longer ago than this. */
const STALE_MS = 60_000
/** Left open and in view, it asks this often. */
const EVERY_MS = 30 * 60_000

/** The build that `/api/version` names, or null when the answer is something else. */
function buildIn(answer: unknown): string | null {
  if (typeof answer !== 'object' || answer === null) return null
  const build = 'build' in answer ? answer.build : null
  return typeof build === 'string' && build !== '' ? build : null
}

/**
 * Keeps which build the page was opened with, and whether another one is live by
 * now. The first answer is the page's own, as it has only just been loaded.
 */
export function createVersionMemory() {
  let opened: string | null = null
  let isBehind = false
  const listeners = new Set<() => void>()
  return {
    hear(answer: unknown) {
      const build = buildIn(answer)
      if (!build) return
      opened ??= build
      isBehind = build !== opened
      for (const changed of listeners) changed()
    },
    isBehind: () => isBehind,
    subscribe(changed: () => void) {
      listeners.add(changed)
      return () => {
        listeners.delete(changed)
      }
    },
  }
}

const memory = createVersionMemory()

/** True while a newer version of the panel is out than the one that is open. */
export function useNewVersion(): boolean {
  return useSyncExternalStore(memory.subscribe, memory.isBehind, () => false)
}

/** Asks for the build that is live: now, on coming back, and now and then. */
export function watchVersion(): () => void {
  let askedAt = 0

  async function ask() {
    askedAt = Date.now()
    try {
      const response = await fetch('/api/version', { cache: 'no-store' })
      memory.hear(await response.json())
    } catch {
      // No connection for a moment. The next time will do.
    }
  }

  function askInView() {
    if (document.visibilityState !== 'visible') return
    if (Date.now() - askedAt > STALE_MS) void ask()
  }

  void ask()
  document.addEventListener('visibilitychange', askInView)
  const timer = window.setInterval(askInView, EVERY_MS)
  return () => {
    document.removeEventListener('visibilitychange', askInView)
    window.clearInterval(timer)
  }
}
