'use client'

import { Check, Search, X } from 'lucide-react'

import type { ToolCall, ToolResult } from '@/lib/ai/chat'
import { OUTCOME_WORDS, readable, type ChatItem } from '@/lib/ai/chatView'
import { argRows, changeWords, lookupWords } from '@/lib/ai/toolWords'

/** Something the agent looked at, in one line. What exactly is folded away. */
export function LookupLine({ item }: { item: Extract<ChatItem, { kind: 'lookup' }> }) {
  return (
    <details className="agent-tool">
      <summary>
        <Search size={14} aria-hidden />
        <span>{lookupWords(item.call.name)}</span>
        {item.result.isError ? <span className="pill pill-warn">Failed</span> : null}
      </summary>
      <ToolDetails call={item.call} result={item.result} />
    </details>
  )
}

/** A change the admin has answered, and what came of it. */
export function ChangeLine({ item }: { item: Extract<ChatItem, { kind: 'change' }> }) {
  const { call, result, outcome } = item
  const { title } = changeWords({ call, title: call.name, danger: false })
  const made = outcome === 'made'
  return (
    <details className="agent-tool">
      <summary>
        {made ? <Check size={14} aria-hidden /> : <X size={14} aria-hidden />}
        <span>{title}</span>
        <span className={made ? 'pill pill-ok' : 'pill pill-warn'}>
          {OUTCOME_WORDS[outcome]}
        </span>
      </summary>
      <ToolDetails call={call} result={result} />
    </details>
  )
}

function ToolDetails({ call, result }: { call: ToolCall; result: ToolResult }) {
  return (
    <div className="agent-tool-details">
      <ArgList args={call.args} />
      <pre>{readable(result.text)}</pre>
    </div>
  )
}

export function ArgList({ args }: { args: Record<string, unknown> }) {
  const rows = argRows(args)
  if (rows.length === 0) return null
  return (
    <dl className="agent-args">
      {rows.map((row) => (
        <div key={row.label}>
          <dt>{row.label}</dt>
          <dd>{row.value}</dd>
        </div>
      ))}
    </dl>
  )
}
