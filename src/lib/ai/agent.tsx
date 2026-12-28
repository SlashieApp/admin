'use client'

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react'

import { useWaiting } from '@/lib/waitingCounts'

import { askAgent, loadModels, makeChange } from './agentApi'
import type { AgentChatState } from './agentChat'
import {
  createAgentSession,
  type AgentSession,
  type AgentSessionState,
} from './agentSession'
import { chatContext, openAddress } from './context'
import { fetchLlmKeys } from './llmKeysApi'
import { openNow, type AgentSubject } from './subject'

const AgentContext = createContext<AgentSession | null>(null)

/** One AI agent for the whole panel, for a signed-in admin (BE-174). */
export function AgentProvider({ children }: { children: ReactNode }) {
  const { refresh } = useWaiting()
  const [session] = useState(() =>
    createAgentSession({
      loadKeys: fetchLlmKeys,
      loadModels,
      ask: askAgent,
      makeChange,
      context: (state) =>
        chatContext(openNow(state, openAddress(window.location)), new Date()),
      changed: refresh,
    }),
  )
  return <AgentContext.Provider value={session}>{children}</AgentContext.Provider>
}

export function useAgent(): AgentSession {
  const session = useContext(AgentContext)
  if (!session) throw new Error('useAgent needs AgentProvider above it')
  return session
}

export function useAgentState(): AgentSessionState {
  const { subscribe, state } = useAgent()
  return useSyncExternalStore(subscribe, state, state)
}

/** Its drawer. Not `useAgentState`, or the frame would follow each letter typed. */
export function useIsAgentOpen(): boolean {
  const { subscribe, state } = useAgent()
  const isOpen = () => state().open
  return useSyncExternalStore(subscribe, isOpen, isOpen)
}

/**
 * Goes up with every change the agent made. A page puts it in the effect that
 * loads its data, so it never shows old data beside the chat.
 */
export function useAgentChanges(): number {
  const { subscribe, state } = useAgent()
  const changes = () => state().changes
  return useSyncExternalStore(subscribe, changes, changes)
}

/**
 * For what an admin can ask about: a page or an open item says what it is.
 * While it is on the page, a question goes along with its id, and Ask AI shows
 * that it does.
 */
export function useAskAbout(subject: AgentSubject) {
  const session = useAgent()
  // Made anew each time the page is drawn, so it is known by what is in it.
  const known = JSON.stringify(subject)
  useEffect(() => session.setAbout(JSON.parse(known)), [known, session])
}

export function useAgentChat(): AgentChatState {
  const { chat } = useAgent()
  return useSyncExternalStore(chat.subscribe, chat.state, chat.state)
}
