'use client'

import { X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

import type { Notice } from '@/lib/useStatusChange'

/**
 * Where the frame keeps room for it, over the foot of the page (`Shell`). That
 * is always there, so a screen reader reads what appears in it.
 */
export const NOTICES_ID = 'notices'

/** Long enough to read the line and reach the button. */
const NOTICE_MS = 8000

/** What was just saved, at the bottom of the screen, with Undo. */
export function UndoNotice({
  notice,
  undoKey,
  onClose,
}: {
  notice: Notice | null
  undoKey?: string
  onClose: () => void
}) {
  const region = notice ? document.getElementById(NOTICES_ID) : null
  if (!notice || !region) return null
  return createPortal(
    <NoticeBar
      key={notice.id}
      notice={notice}
      undoKey={undoKey}
      onClose={onClose}
    />,
    region,
  )
}

/**
 * Goes away by itself, but not while the pointer or the keyboard is on it, and
 * never when something was not saved.
 */
export function NoticeBar({
  notice,
  undoKey,
  onClose,
}: {
  notice: Notice
  /** The letter that does what Undo does. */
  undoKey?: string
  onClose: () => void
}) {
  const [held, setHeld] = useState(false)
  const failed = notice.tone === 'error'
  const stays = failed || notice.stays

  useEffect(() => {
    if (held || stays) return
    const timer = window.setTimeout(onClose, NOTICE_MS)
    return () => window.clearTimeout(timer)
  }, [held, stays, onClose])

  return (
    <div
      className={failed ? 'notice is-error' : 'notice'}
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
    >
      <p>{notice.text}</p>
      {notice.undo ? (
        <button
          type="button"
          className="notice-undo"
          aria-keyshortcuts={undoKey}
          onClick={notice.undo}
        >
          Undo
          {undoKey ? <kbd aria-hidden>{undoKey}</kbd> : null}
        </button>
      ) : null}
      <button
        type="button"
        className="notice-close"
        aria-label="Close this message"
        onClick={onClose}
      >
        <X size={18} aria-hidden />
      </button>
    </div>
  )
}
