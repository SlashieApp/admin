'use client'

import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import type { MouseEvent } from 'react'

import { listMemory, stepBefore } from '@/lib/listMemory'

/**
 * The way back to a list, beside the title of what was opened from it. It leads
 * to the list as it was left: its filters, its page and the row that was opened.
 */
export function BackLink({
  href,
  label,
  onBack,
}: {
  /** The list's own address, such as `/tasks`. */
  href: string
  label: string
  /** The list is on this same page, so closing what is open shows it. */
  onBack?: () => void
}) {
  const router = useRouter()

  function onClick(event: MouseEvent<HTMLAnchorElement>) {
    // For another tab or window.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    if (onBack) {
      event.preventDefault()
      onBack()
      return
    }
    // One step back is that list, and the browser knows where on it we were.
    if (stepBefore() === event.currentTarget.href) {
      event.preventDefault()
      router.back()
      return
    }
    listMemory.goBackTo(href)
  }

  return (
    <Link
      href={listMemory.addressOf(href)}
      className="round"
      aria-label={`Back to ${label}`}
      onClick={onClick}
    >
      <ArrowLeft size={18} aria-hidden />
    </Link>
  )
}
