import { MAX_STEPS, type AgentChatState, type ChatNotice } from './agentChat'
import type { ToolCall, ToolResult, WaitingCall } from './chat'
import { TOOL_NAMES } from './toolWords'

/** What the chat shows for each state of it (BE-174). The components only draw. */

export type ChangeOutcome = 'made' | 'declined' | 'failed'

export type ChatItem = { key: string } & (
  | { kind: 'question'; text: string }
  | { kind: 'answer'; text: string }
  | { kind: 'lookup'; call: ToolCall; result: ToolResult }
  /** A change the admin still has to answer. */
  | { kind: 'card'; card: WaitingCall }
  /** A change that was answered. */
  | { kind: 'change'; call: ToolCall; result: ToolResult; outcome: ChangeOutcome }
)

/** Why the agent stopped, and the button that lets it go on, if it can. */
export const CHAT_NOTICES: Record<ChatNotice, { words: string; action: string | null }> = {
  'cut-off': {
    words: 'The answer was cut off because it got too long.',
    action: 'Go on',
  },
  refused: {
    words: 'The model refused to answer this. Reword it, or pick another model.',
    action: null,
  },
  stopped: { words: 'Stopped.', action: 'Go on' },
  'many-steps': {
    words: `It has taken ${MAX_STEPS} steps without an answer.`,
    action: 'Let it go on',
  },
}

export const OUTCOME_WORDS: Record<ChangeOutcome, string> = {
  made: 'Done',
  declined: 'Not done. You said no',
  failed: 'Not done',
}

export function chatItems(state: AgentChatState): ChatItem[] {
  return state.messages.flatMap((message, index): ChatItem[] => {
    if (message.role === 'user') {
      return [{ key: `${index}`, kind: 'question', text: message.label ?? message.text }]
    }
    if (message.role === 'tools') return []
    const next = state.messages[index + 1]
    const results = next?.role === 'tools' ? next.results : state.settled
    return [
      ...(message.text
        ? [{ key: `${index}`, kind: 'answer' as const, text: message.text }]
        : []),
      ...message.calls.flatMap((call): ChatItem[] => {
        const key = `${index}-${call.id}`
        const result = results.find((one) => one.id === call.id)
        if (result) return [answered(key, call, result)]
        const card = state.waiting.find((one) => one.call.id === call.id)
        return card ? [{ key, kind: 'card', card }] : []
      }),
    ]
  })
}

function answered(key: string, call: ToolCall, result: ToolResult): ChatItem {
  if (!TOOL_NAMES.changes.includes(call.name)) {
    return { key, kind: 'lookup', call, result }
  }
  const outcome = result.declined ? 'declined' : result.isError ? 'failed' : 'made'
  return { key, kind: 'change', call, result, outcome }
}

/** The most of a tool's answer that is shown. The model had all of it. */
const SHOWN_MAX = 4_000

/** A tool's answer for the admin: data one part to a line, words as they are. */
export function readable(text: string): string {
  const laidOut = parsed(text)
  return laidOut.length > SHOWN_MAX ? `${laidOut.slice(0, SHOWN_MAX)}\n…` : laidOut
}

function parsed(text: string): string {
  try {
    return JSON.stringify(JSON.parse(text), null, 2)
  } catch {
    return text
  }
}

/**
 * Pages of this panel that hold what an answer may point at. The API's prompt
 * teaches the model the same ones.
 */
const LINKABLE = /^\/(users|tasks|inbox|feedback|reports|wiki|issues)(\/|$)/

/**
 * The link if an answer may have it, else null. An answer can repeat what a
 * user wrote, so it never links outside the panel: such a link could carry
 * what the agent read to someone else.
 */
export function linkFor(href: string | undefined): string | null {
  if (!href?.startsWith('/')) return null
  const here = 'https://panel.invalid'
  if (!URL.canParse(href, here)) return null
  const { origin, pathname, search } = new URL(href, here)
  return origin === here && LINKABLE.test(pathname) ? `${pathname}${search}` : null
}
