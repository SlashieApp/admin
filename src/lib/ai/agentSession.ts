import { createAgentChat, type AgentChat } from './agentChat'
import type { ChatReply, ChatRequest, ModelChoice, ToolCall, ToolResult } from './chat'
import { llmKeyErrorMessage, type LlmKey } from './llmKeys'
import type { AgentQuestion } from './questions'

export type ModelList =
  | { state: 'loading' }
  | { state: 'ready'; choices: ModelChoice[] }
  | { state: 'failed'; error: string }

export type AgentSessionState = {
  /** The drawer. The agent's own page shows the same chat without it. */
  open: boolean
  /** Null until they are known. */
  keys: LlmKey[] | null
  keysError: string | null
  /** The key picked in this visit. Null: the default one. */
  pickedKeyId: string | null
  /** The model picked in this visit, for each key. */
  pickedModels: Record<string, string>
  models: Record<string, ModelList>
  /** A button's question that waits for a key or a model. */
  queued: AgentQuestion | null
  /** What the admin is typing. Kept while the drawer is shut. */
  draft: string
  /** Goes up with every change the agent made, so a page can load again. */
  changes: number
}

export type AgentSession = {
  chat: AgentChat
  state(): AgentSessionState
  subscribe(listener: () => void): () => void
  open(): void
  close(): void
  loadKeys(): Promise<void>
  /**
   * The models a key can use, the picked key's if none is named. Asked once,
   * and again after a failure.
   */
  loadModels(keyId?: string): Promise<void>
  /** For a key that was replaced: the new one may reach other models. */
  forgetModels(keyId: string): void
  pickKey(id: string): void
  pickModel(model: string): void
  setDraft(text: string): void
  ask(text: string): Promise<void>
  /** Opens the agent on a new chat that starts with this question. */
  analyse(question: AgentQuestion): Promise<void>
  startQueued(): Promise<void>
  newChat(): void
}

type Needs = {
  loadKeys(): Promise<LlmKey[]>
  loadModels(keyId: string): Promise<ModelChoice[]>
  ask(request: ChatRequest, signal: AbortSignal): Promise<ChatReply>
  makeChange(call: ToolCall): Promise<ToolResult>
  /** The date and the page the admin is on, for the model. */
  context(): string
  changed(): void
}

export function activeKey(state: AgentSessionState): LlmKey | null {
  const keys = state.keys ?? []
  return (
    keys.find((key) => key.id === state.pickedKeyId) ??
    keys.find((key) => key.isDefault) ??
    keys[0] ??
    null
  )
}

/** The model picked for the key in use, else its default. Empty: none yet. */
export function activeModel(state: AgentSessionState): string {
  const key = activeKey(state)
  return key ? (state.pickedModels[key.id] ?? key.defaultModel ?? '') : ''
}

export function isReady(state: AgentSessionState): boolean {
  return activeModel(state) !== ''
}

/**
 * The agent as one signed-in admin has it (BE-174): one chat, the key and the
 * model in use, and whether the drawer is open. In memory only, so it is gone
 * when the panel is closed or reloaded.
 */
export function createAgentSession(needs: Needs): AgentSession {
  let state: AgentSessionState = {
    open: false,
    keys: null,
    keysError: null,
    pickedKeyId: null,
    pickedModels: {},
    models: {},
    queued: null,
    draft: '',
    changes: 0,
  }
  const listeners = new Set<() => void>()

  function set(patch: Partial<AgentSessionState>) {
    state = { ...state, ...patch }
    for (const listener of listeners) listener()
  }

  const chat = createAgentChat({
    ask: needs.ask,
    makeChange: needs.makeChange,
    choice: () => ({ keyId: activeKey(state)?.id ?? '', model: activeModel(state) }),
    changed() {
      set({ changes: state.changes + 1 })
      needs.changed()
    },
  })

  async function loadKeys() {
    try {
      set({ keys: await needs.loadKeys(), keysError: null })
    } catch (error) {
      set({ keysError: llmKeyErrorMessage(error) })
    }
  }

  async function startQueued() {
    const { queued } = state
    if (!queued || !isReady(state)) return
    chat.restart()
    // A change is on its way, so the old chat is still there. The question waits.
    if (chat.state().messages.length > 0) return
    set({ queued: null })
    await chat.send({ text: queued.text, label: queued.label, context: needs.context() })
  }

  return {
    chat,
    state: () => state,

    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },

    open: () => set({ open: true }),
    close: () => set({ open: false }),
    loadKeys,

    async loadModels(id = activeKey(state)?.id) {
      if (!id) return
      const known = state.models[id]
      if (known && known.state !== 'failed') return
      const put = (list: ModelList) => set({ models: { ...state.models, [id]: list } })
      put({ state: 'loading' })
      try {
        put({ state: 'ready', choices: await needs.loadModels(id) })
      } catch (error) {
        put({ state: 'failed', error: llmKeyErrorMessage(error) })
      }
    },

    forgetModels(id) {
      const models = { ...state.models }
      delete models[id]
      set({ models })
    },

    pickKey: (id) => set({ pickedKeyId: id }),

    pickModel(model) {
      const id = activeKey(state)?.id
      if (id) set({ pickedModels: { ...state.pickedModels, [id]: model } })
    },

    setDraft: (draft) => set({ draft }),

    async ask(text) {
      const words = text.trim()
      if (!words || !isReady(state)) return
      set({ queued: null, draft: '' })
      await chat.send({ text: words, context: needs.context() })
    },

    async analyse(question) {
      set({ open: true, queued: question })
      if (!state.keys) await loadKeys()
      await startQueued()
    },

    startQueued,

    newChat() {
      set({ queued: null })
      chat.restart()
    },
  }
}
