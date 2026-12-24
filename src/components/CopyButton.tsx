'use client'

import { Check, Copy } from 'lucide-react'
import { useState } from 'react'

export function CopyButton({
  value,
  label = 'Copy',
  what,
  className = 'btn',
}: {
  value: string
  label?: string
  /** What it copies, for a screen reader, when the label does not say so. */
  what?: string
  className?: string
}) {
  /** What came of it, for a moment. */
  const [said, setSaid] = useState<'Copied' | 'Could not copy' | null>(null)

  async function onCopy() {
    try {
      await navigator.clipboard.writeText(value)
      setSaid('Copied')
    } catch {
      setSaid('Could not copy')
    }
    window.setTimeout(() => setSaid(null), 1800)
  }

  return (
    <button
      type="button"
      className={className}
      onClick={() => void onCopy()}
    >
      {said === 'Copied' ? (
        <Check size={16} aria-hidden />
      ) : (
        <Copy size={16} aria-hidden />
      )}
      {said ?? label}
      {what ? <span className="visually-hidden"> {what}</span> : null}
    </button>
  )
}
