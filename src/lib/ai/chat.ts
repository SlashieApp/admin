import type { LlmProvider } from '@codegen/schema'

/**
 * A chat with the panel's AI agent (BE-174), as the browser keeps it. It lives
 * in the page's memory only: nothing is saved, and the server keeps nothing
 * between two steps.
 */

/** One tool the model asked for. */
export type ToolCall = {
  /** The provider's id. Unique within one reply, not across a whole chat. */
  id: string
  name: string
  args: Record<string, unknown>
  /** Set when the model sent arguments nobody can read. The tool never runs. */
  problem?: string
}

/** What came back, as the model reads it. */
export type ToolResult = {
  id: string
  name: string
  text: string
  isError: boolean
  /** What came of it in a few words, for the admin. The API sends them. */
  words?: string
  /** Who or what a change was about, kept from its card. */
  targets?: WaitingTarget[]
  /** The admin said no, or wrote something else instead of answering the card. */
  declined?: true
}

export type UserMessage = {
  role: 'user'
  text: string
  /** Shown in place of a long prepared question. */
  label?: string
  /** Where the admin was, and the date. Sent with the text, not shown. */
  context?: string
}

export type AssistantMessage = {
  role: 'assistant'
  provider: LlmProvider
  /**
   * The provider's own message, sent back to it unchanged: some hold signed
   * reasoning that must not be touched. Null when it must not go back as it
   * came, for example when it was cut off in the middle of a tool call.
   */
  raw: unknown
  text: string
  calls: ToolCall[]
}

export type ToolsMessage = { role: 'tools'; results: ToolResult[] }

export type ChatMessage = UserMessage | AssistantMessage | ToolsMessage

/** Someone or something a change is about, looked up by the server. */
export type WaitingTarget = { label: string; href: string | null }

/** A change the model asked for. It runs only when the admin confirms it. */
export type WaitingCall = {
  call: ToolCall
  title: string
  danger: boolean
  targets: WaitingTarget[]
}

/**
 * Why the model stopped. `tools`: it asked for tools, so there is a next step.
 * After `cut-off` and `refused` no tool runs.
 */
export type ChatStop = 'done' | 'tools' | 'cut-off' | 'refused'

/** What the browser sends for one step. */
export type ChatRequest = {
  keyId: string
  model: string
  messages: ChatMessage[]
}

/** One step's answer: what the model said, and what was looked up for it. */
export type ChatReply = {
  message: AssistantMessage
  /** Tools that only read. They ran already. */
  results: ToolResult[]
  /** Changes, none of them made. */
  waiting: WaitingCall[]
  stop: ChatStop
}

/** A model a key can use. */
export type ModelChoice = { id: string; label: string }
