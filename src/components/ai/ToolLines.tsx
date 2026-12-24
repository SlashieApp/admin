'use client'

import { Check, ChevronDown, X } from 'lucide-react'
import Link from 'next/link'
import type { ReactNode } from 'react'

import type { ToolCall, WaitingTarget } from '@/lib/ai/chat'
import { OUTCOME_WORDS, readable, type ChatItem } from '@/lib/ai/chatView'
import {
  argRows,
  askedWords,
  changeWords,
  lookupWords,
} from '@/lib/ai/toolWords'

/** Something the agent looked at, in one line. What exactly is folded away. */
export function LookupLine({
  item: { call, result },
}: {
  item: Extract<ChatItem, { kind: 'lookup' }>
}) {
  const asked = askedWords(call)
  return (
    <ToolLine
      isDone={!result.isError}
      words={lookupWords(call.name)}
      pill={result.isError ? 'Failed' : null}
    >
      <Rows
        rows={[
          { label: 'Asked for', value: asked },
          result.isError
            ? { label: 'What went wrong', value: result.text }
            : { label: 'Found', value: result.words },
        ]}
      />
      {result.isError ? null : <AllData text={result.text} />}
    </ToolLine>
  )
}

/** A change the admin has answered, and what came of it. */
export function ChangeLine({
  item: { call, result, outcome },
}: {
  item: Extract<ChatItem, { kind: 'change' }>
}) {
  const isDone = outcome === 'made'
  const { title, done } = changeWords({ call, title: call.name, danger: false })
  return (
    <ToolLine
      isDone={isDone}
      words={isDone ? done : title}
      pill={OUTCOME_WORDS[outcome]}
      isBad={outcome === 'failed'}
    >
      <ChangeFacts call={call} targets={result.targets ?? []} />
      <Rows
        rows={[
          {
            label: 'Result',
            value: isDone
              ? result.words
              : outcome === 'declined'
                ? 'Nothing was changed.'
                : result.text,
          },
        ]}
      />
      {isDone ? <AllData text={result.text} /> : null}
    </ToolLine>
  )
}

function ToolLine({
  isDone,
  words,
  pill,
  isBad = !isDone,
  children,
}: {
  isDone: boolean
  words: string
  pill: string | null
  isBad?: boolean
  children: ReactNode
}) {
  const tone = isDone ? ' pill-ok' : isBad ? ' pill-bad' : ''
  return (
    <details className="agent-tool">
      <summary>
        {isDone ? (
          <Check size={16} className="is-ok" aria-hidden />
        ) : (
          <X size={16} className={isBad ? 'is-bad' : undefined} aria-hidden />
        )}
        <span>{words}</span>
        {pill ? <span className={`pill${tone}`}>{pill}</span> : null}
        <ChevronDown size={14} className="agent-tool-more" aria-hidden />
      </summary>
      <div className="agent-tool-details">{children}</div>
    </details>
  )
}

/** The answer as the model got it. */
function AllData({ text }: { text: string }) {
  return (
    <details className="agent-data">
      <summary>All of the data</summary>
      <pre>{readable(text)}</pre>
    </details>
  )
}

/** Who or what a change is about, and every detail of it. */
export function ChangeFacts({
  call,
  targets,
}: {
  call: ToolCall
  targets: readonly WaitingTarget[]
}) {
  return (
    <>
      {targets.length > 0 ? (
        <ul className="agent-targets">
          {targets.map((target) => (
            <li key={target.label}>
              {target.href ? (
                <Link href={target.href} className="table-link">
                  {target.label}
                </Link>
              ) : (
                target.label
              )}
            </li>
          ))}
        </ul>
      ) : null}
      <Rows rows={argRows(call)} />
    </>
  )
}

/** A row that has nothing to say is left out. */
function Rows({ rows }: { rows: { label: string; value?: string }[] }) {
  const said = rows.filter((row) => row.value)
  if (said.length === 0) return null
  return (
    <dl className="agent-rows">
      {said.map((row) => (
        <div key={row.label}>
          <dt>{row.label}</dt>
          <dd>{row.value}</dd>
        </div>
      ))}
    </dl>
  )
}
