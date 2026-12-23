'use client'

import Link from 'next/link'

import { feedbackPath } from '@/lib/feedback'
import { reportsPath } from '@/lib/reports'
import { WAITING_PATHS, type WaitingKind } from '@/lib/waiting'
import { useWaiting } from '@/lib/waitingCounts'

const KINDS: { kind: WaitingKind; label: string; href: string }[] = [
  { kind: 'reports', label: 'Reports', href: reportsPath() },
  { kind: 'checks', label: 'Right to work', href: WAITING_PATHS.checks },
  { kind: 'feedback', label: 'Feedback', href: feedbackPath() },
]

/** The three kinds of work in the Inbox, each with how many wait. */
export function InboxTabs({ open }: { open: WaitingKind }) {
  const { counts } = useWaiting()
  return (
    <nav className="tabs" aria-label="Inbox">
      {KINDS.map(({ kind, label, href }) => (
        <Link
          key={kind}
          href={href}
          className={kind === open ? 'tab is-active' : 'tab'}
          aria-current={kind === open ? 'page' : undefined}
        >
          {label}
          {counts ? (
            <>
              <span className="tab-count" aria-hidden>
                {counts[kind]}
              </span>
              <span className="visually-hidden">, {counts[kind]} waiting</span>
            </>
          ) : null}
        </Link>
      ))}
    </nav>
  )
}
