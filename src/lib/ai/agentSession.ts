import { createAgentChat, type AgentChat } from './agentChat'
import type { ChatReply, ChatRequest, ModelChoice, ToolCall, ToolResult } from './chat'
import { llmKeyErrorMessage, type LlmKey } from './llmKeys'
import type { AgentQuestion } from './questions'
import { readyQuestion, subjectPath, type AgentSubject } from './subject'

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
  /** What the page has open. Null for a page that has nothing to name. */
  about: AgentSubject | null
  /** The page of what the admin took away. Nothing of that is sent along. */
  dropped: string | null
  /** A question that is ready to be pressed. Nothing has been sent yet. */
  offered: Offer | null
  /** What the admin is typing. Kept while the drawer is shut. */
  draft: string
  /** Goes up with every change the agent made, so a page can load again. */
  changes: number
}

/** `on` is the page of what the question is about, when that was open. */
type Offer = { question: AgentQuestion; on: string | null }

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
  /** Says what a page has open. What comes back takes it away again. */
  setAbout(about: AgentSubject): () => void
  /** The admin does not want to ask about what is open. */
  dropAbout(): void
  /** What the admin typed. */
  ask(text: string): Promise<void>
  /** A question that was ready, in the chat there is. */
  askReady(question: AgentQuestion): Promise<void>
  /** Opens the agent with the question that is ready for what is open. */
  offer(): void
  /**
   * Opens the agent on a new chat that starts with this question. When it
   * cannot start yet, the question is offered.
   */
  analyse(question: AgentQuestion): Promise<void>
  newChat(): void
}

type Needs = {
  loadKeys(): Promise<LlmKey[]>
  loadModels(keyId: string): Promise<ModelChoice[]>
  ask(request: ChatRequest, signal: AbortSignal): Promise<ChatReply>
  makeChange(call: ToolCall): Promise<ToolResult>
  /** The date and what the admin has open, for the model. */
  context(state: AgentSessionState): string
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

/** What a question goes along with now. Null when the admin took it away. */
export function subjectNow({
  about,
  dropped,
}: AgentSessionState): AgentSubject | null {
  return about && subjectPath(about) !== dropped ? about : null
}

/**
 * The question that was offered, where it belongs: beside what it is about, or
 * on the agent's own page, where nothing else is open.
 */
export function offeredNow(
  { about, offered }: AgentSessionState,
  onItsPage: boolean,
): AgentQuestion | null {
  if (!offered) return null
  const open = about && subjectPath(about)
  return onItsPage || offered.on === open ? offered.question : null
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
    about: null,
    dropped: null,
    offered: null,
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

  /** Opens the agent with this question. Asking about something takes it back. */
  function show(question: AgentQuestion | null) {
    const on = state.about && subjectPath(state.about)
    set({
      open: true,
      dropped: state.dropped === on ? null : state.dropped,
      offered: question && { question, on },
    })
  }

  async function askReady({ text, label }: AgentQuestion) {
    if (!isReady(state) || chat.state().busy) return
    set({ offered: null })
    await chat.send({ text, label, context: needs.context(state) })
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

    setAbout(about) {
      set({ about })
      return () => {
        // Another page may have said by now what it has open.
        if (state.about === about) set({ about: null })
      }
    },

    dropAbout() {
      if (state.about) set({ dropped: subjectPath(state.about), offered: null })
    },

    async ask(text) {
      const words = text.trim()
      if (!words || !isReady(state) || chat.state().busy) return
      set({ offered: null, draft: '' })
      await chat.send({ text: words, context: needs.context(state) })
    },

    askReady,
    offer: () => show(state.about && readyQuestion(state.about)),

    async analyse(question) {
      show(question)
      if (!state.keys) await loadKeys()
      // Taken away, or another question was offered, while the keys loaded.
      if (state.offered?.question !== question || !isReady(state)) return
      chat.restart()
      // A change is on its way, so the old chat is still there. The question waits.
      if (chat.state().messages.length === 0) await askReady(question)
    },

    newChat() {
      // The chat stays while a change is on its way (`restart`), and so does this.
      if (chat.state().busy === 'changing') return
      set({ offered: null })
      chat.restart()
    },
  }
}
