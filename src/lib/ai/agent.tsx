'use client'

import {
  createContext,
  useContext,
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
import { chatContext } from './context'
import { fetchLlmKeys } from './llmKeysApi'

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
      context: () => chatContext(window.location.pathname, new Date()),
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

/**
 * Goes up with every change the agent made. A page puts it in the effect that
 * loads its data, so it never shows old data beside the chat.
 */
export function useAgentChanges(): number {
  return useAgentState().changes
}

export function useAgentChat(): AgentChatState {
  const { chat } = useAgent()
  return useSyncExternalStore(chat.subscribe, chat.state, chat.state)
}
