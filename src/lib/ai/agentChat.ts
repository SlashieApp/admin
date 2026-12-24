import type {
  ChatMessage,
  ChatReply,
  ChatRequest,
  ToolCall,
  ToolResult,
  UserMessage,
  WaitingCall,
} from './chat'

/** Answers in a row without the admin saying anything. Then it asks to go on. */
export const MAX_STEPS = 12

/** Why nothing is moving, when it is neither an answer nor an error. */
export type ChatNotice = 'cut-off' | 'refused' | 'stopped' | 'many-steps'

export type AgentChatState = {
  messages: ChatMessage[]
  /** Results already in for the model's last message, while a card still waits. */
  settled: ToolResult[]
  /** Changes the admin has not answered yet. */
  waiting: WaitingCall[]
  busy: 'thinking' | 'changing' | null
  error: string | null
  notice: ChatNotice | null
  /** This one is new, and the one before it can still be brought back. */
  hasLast: boolean
}

export type AgentChat = {
  state(): AgentChatState
  subscribe(listener: () => void): () => void
  send(message: Omit<UserMessage, 'role'>): Promise<void>
  /** Makes one waiting change, then lets the model go on. */
  confirm(callId: string): Promise<void>
  decline(callId: string): Promise<void>
  stop(): void
  /** Try again, or carry on from where it stopped. */
  goOn(): Promise<void>
  restart(): void
  /** Puts back what `restart` cleared, until something is asked in the new chat. */
  bringBack(): void
}

type Needs = {
  ask(request: ChatRequest, signal: AbortSignal): Promise<ChatReply>
  makeChange(call: ToolCall): Promise<ToolResult>
  /** The key and model chosen now. They may change in the middle of a chat. */
  choice(): Pick<ChatRequest, 'keyId' | 'model'>
  /** Something in Slashie was changed, so what is on screen may be old. */
  changed(): void
}

const EMPTY: AgentChatState = {
  messages: [],
  settled: [],
  waiting: [],
  busy: null,
  error: null,
  notice: null,
  hasLast: false,
}

const DECLINED = 'The admin declined this. Nothing was changed.'
const PASSED_OVER =
  'The admin did not confirm this and wrote something else instead. Nothing was changed.'

/**
 * One chat with the AI agent (BE-174). The server answers one step at a time;
 * this keeps the chat, sends lookups' results back by itself, and stops at
 * every change until the admin has answered its card.
 */
export function createAgentChat({ ask, makeChange, choice, changed }: Needs): AgentChat {
  let state = EMPTY
  let last: AgentChatState | null = null
  let asking = new AbortController()
  const listeners = new Set<() => void>()

  function set(patch: Partial<AgentChatState>) {
    state = { ...state, ...patch }
    for (const listener of listeners) listener()
  }

  /** Asks step after step until there is an answer, a card, or a reason to stop. */
  async function run(...said: ChatMessage[]) {
    const mine = (asking = new AbortController())
    last = null
    set({
      messages: [...state.messages, ...said],
      busy: 'thinking',
      error: null,
      notice: null,
      hasLast: false,
    })
    for (let step = 0; step < MAX_STEPS; step += 1) {
      let reply: ChatReply
      try {
        reply = await ask({ ...choice(), messages: state.messages }, mine.signal)
      } catch (error) {
        if (!mine.signal.aborted) set({ busy: null, error: wordsOf(error) })
        return
      }
      // Stopped or started again meanwhile: this answer is nobody's any more.
      if (mine.signal.aborted) return
      set({ messages: [...state.messages, reply.message] })
      if (reply.stop !== 'tools') {
        set({ busy: null, notice: reply.stop === 'done' ? null : reply.stop })
        return
      }
      set({ settled: reply.results, waiting: reply.waiting })
      if (reply.waiting.length > 0) {
        set({ busy: null })
        return
      }
      handBack()
    }
    set({ busy: null, notice: 'many-steps' })
  }

  /** Gives the model every result at once, in the order it asked. */
  function handBack() {
    const last = state.messages.at(-1)
    const calls = last?.role === 'assistant' ? last.calls : []
    const results = calls.flatMap(
      (call) => state.settled.find((result) => result.id === call.id) ?? [],
    )
    set({
      messages: [...state.messages, { role: 'tools', results }],
      settled: [],
      waiting: [],
    })
  }

  function settle(result: ToolResult) {
    set({
      settled: [...state.settled, result],
      waiting: state.waiting.filter((card) => card.call.id !== result.id),
    })
  }

  const declined = ({ call, targets }: WaitingCall, text: string): ToolResult => ({
    id: call.id,
    name: call.name,
    text,
    isError: true,
    targets,
    declined: true,
  })

  async function goOnIfAnswered() {
    if (state.waiting.length > 0) return set({ busy: null })
    handBack()
    await run()
  }

  function waitingFor(callId: string): WaitingCall | undefined {
    return state.busy ? undefined : state.waiting.find((card) => card.call.id === callId)
  }

  return {
    state: () => state,

    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },

    async send(message) {
      if (state.busy) return
      for (const card of state.waiting) settle(declined(card, PASSED_OVER))
      if (state.settled.length > 0) handBack()
      await run({ role: 'user', ...message })
    },

    async confirm(callId) {
      const card = waitingFor(callId)
      if (!card) return
      set({ busy: 'changing' })
      settle({ ...(await makeChange(card.call)), targets: card.targets })
      changed()
      await goOnIfAnswered()
    },

    async decline(callId) {
      const card = waitingFor(callId)
      if (!card) return
      settle(declined(card, DECLINED))
      await goOnIfAnswered()
    },

    stop() {
      if (state.busy !== 'thinking') return
      asking.abort()
      set({ busy: null, notice: 'stopped' })
    },

    async goOn() {
      if (state.busy || state.waiting.length > 0) return
      if (state.messages.at(-1)?.role !== 'assistant') return run()
      await run({ role: 'user', text: 'Go on from where you stopped.', label: 'Go on' })
    },

    restart() {
      // A change on its way cannot be called back, so its result is not lost.
      if (state.busy === 'changing') return
      asking.abort()
      if (state.messages.length > 0) {
        last = state.busy ? { ...state, busy: null, notice: 'stopped' } : state
      }
      set({ ...EMPTY, hasLast: last !== null })
    },

    bringBack() {
      if (!last || state.messages.length > 0) return
      const before = last
      last = null
      set(before)
    },
  }
}

function wordsOf(error: unknown): string {
  return error instanceof Error && error.message
    ? error.message
    : 'Something went wrong. Try again.'
}
