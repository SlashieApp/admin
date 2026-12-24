'use client'

import { useId, useState } from 'react'

import { ChangeFacts } from '@/components/ai/ToolLines'
import type { WaitingCall } from '@/lib/ai/chat'
import { changeWords } from '@/lib/ai/toolWords'
import { dropSecondPress } from '@/lib/doublePress'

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

  // The card goes and the next one takes its place, with the same buttons. The
  // second press of a double click is no answer to that one.
  function answer(give: () => void) {
    if (busy) return
    dropSecondPress(performance.now())
    give()
  }

  return (
    <div className="agent-card" role="group" aria-labelledby={titleId}>
      <p className="meta">This would make a change. Nothing has happened yet.</p>
      <h3 id={titleId}>{title}</h3>
      <ChangeFacts call={card.call} targets={card.targets} />
      {because ? <p className="agent-because">{because}</p> : null}
      <div className="confirm-actions">
        <button
          type="button"
          className={danger ? 'btn btn-danger-yes' : 'btn btn-primary'}
          aria-disabled={busy}
          onClick={() =>
            answer(() => {
              setClicked(true)
              onConfirm()
            })
          }
        >
          {busy && clicked ? 'Working…' : 'Confirm'}
        </button>
        <button
          type="button"
          className="btn"
          aria-disabled={busy}
          onClick={() => answer(onDecline)}
        >
          Don’t do it
        </button>
      </div>
    </div>
  )
}
