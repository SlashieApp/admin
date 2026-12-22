'use client'

import { X } from 'lucide-react'
import { useEffect, useState } from 'react'

import type { Notice } from '@/lib/useStatusChange'

/** Long enough to read the line and reach the button. */
const NOTICE_MS = 8000

/** What was just saved, at the bottom of the screen, with Undo. */
export function UndoNotice({
  notice,
  onClose,
}: {
  notice: Notice | null
  onClose: () => void
}) {
  // The region is always on the page, so a screen reader reads what appears in it.
  return (
    <div className="notice-region" role="status">
      {notice ? (
        <NoticeBar key={notice.id} notice={notice} onClose={onClose} />
      ) : null}
    </div>
  )
}

/**
 * Goes away by itself, but not while the pointer or the keyboard is on it, and
 * never when something was not saved.
 */
function NoticeBar({
  notice,
  onClose,
}: {
  notice: Notice
  onClose: () => void
}) {
  const [held, setHeld] = useState(false)
  const failed = notice.tone === 'error'

  useEffect(() => {
    if (held || failed) return
    const timer = window.setTimeout(onClose, NOTICE_MS)
    return () => window.clearTimeout(timer)
  }, [held, failed, onClose])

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
        <button type="button" className="notice-undo" onClick={notice.undo}>
          Undo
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
