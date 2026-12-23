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
  const [copied, setCopied] = useState(false)

  async function onCopy() {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      setCopied(false)
    }
  }

  return (
    <button
      type="button"
      className={className}
      onClick={() => void onCopy()}
    >
      {copied ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />}
      {copied ? 'Copied' : label}
      {what ? <span className="visually-hidden"> {what}</span> : null}
    </button>
  )
}
