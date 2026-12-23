'use client'

import Link from 'next/link'
import { useId, useState } from 'react'

import { ArgList } from '@/components/ai/ToolLines'
import type { WaitingCall } from '@/lib/ai/chat'
import { changeWords } from '@/lib/ai/toolWords'

/**
 * A change the agent asks for (BE-174): what, to whom, and every detail of it.
 * Nothing has happened yet, and nothing does until Confirm is clicked.
 */
export function ChangeCard({
  card,
  busy,
  onConfirm,
  onDecline,
}: {
  card: WaitingCall
  busy: boolean
  onConfirm: () => void
  onDecline: () => void
}) {
  const titleId = useId()
  // Two cards can wait at once. Only the one that was clicked says "Working…".
  const [clicked, setClicked] = useState(false)
  const { title, danger, because } = changeWords(card)
  return (
    <div className="agent-card" role="group" aria-labelledby={titleId}>
      <p className="meta">The agent wants to make a change. Nothing has happened yet.</p>
      <h3 id={titleId}>{title}</h3>
      {card.targets.length > 0 ? (
        <ul className="agent-card-targets">
          {card.targets.map((target) => (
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
      <ArgList args={card.call.args} />
      {because ? <p className="agent-card-because">{because}</p> : null}
      <div className="confirm-actions">
        <button
          type="button"
          className={danger ? 'btn btn-danger' : 'btn btn-primary'}
          aria-disabled={busy}
          onClick={() => {
            if (busy) return
            setClicked(true)
            onConfirm()
          }}
        >
          {busy && clicked ? 'Working…' : 'Confirm'}
        </button>
        <button
          type="button"
          className="btn btn-ghost"
          aria-disabled={busy}
          onClick={() => {
            if (!busy) onDecline()
          }}
        >
          Don’t do it
        </button>
      </div>
    </div>
  )
}
