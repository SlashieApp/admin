'use client'

import Link, { useLinkStatus } from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useTransition } from 'react'

import { ADMIN_OPS_RANGES, type AdminOpsRange } from '@/lib/opsRange'
import { sameCounts, type WaitingCounts } from '@/lib/waiting'
import { useWaiting } from '@/lib/waitingCounts'

/** The period the numbers below cover. The page stays where it is. */
export function RangeTabs({ range }: { range: AdminOpsRange }) {
  return (
    <nav className="tabs" aria-label="Period">
      {ADMIN_OPS_RANGES.map((row) => (
        <Link
          key={row.value}
          href={`/dashboard?range=${row.value}`}
          scroll={false}
          className={range === row.value ? 'tab is-active' : 'tab'}
          aria-current={range === row.value ? 'page' : undefined}
        >
          {row.label}
          <RangePending />
        </Link>
      ))}
    </nav>
  )
}

/** While it is here the old numbers are dimmed (`.dashboard-doing` in globals.css). */
function RangePending() {
  const { pending } = useLinkStatus()
  return pending ? <span className="range-pending" hidden /> : null
}

function TryAgain() {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  return (
    <button
      type="button"
      className="btn"
      aria-disabled={pending}
      onClick={() => startTransition(() => router.refresh())}
    >
      {pending ? 'Loading…' : 'Try again'}
    </button>
  )
}

/** A part of the dashboard that did not load. The other parts stay. */
export function LoadError({ what, reason }: { what: string; reason: string }) {
  return (
    <div className="banner banner-error load-error" role="alert">
      <p>
        {what} could not be loaded. {reason}
      </p>
      <TryAgain />
    </div>
  )
}

/**
 * Back shows this page as it was left. When the menu's counts have moved on
 * since, the page is loaded again, so the two never say different things.
 */
export function RefreshWhenBehind({ counts }: { counts: WaitingCounts }) {
  const router = useRouter()
  const { counts: now } = useWaiting()
  const behind = now !== null && !sameCounts(now, counts)

  useEffect(() => {
    if (behind) router.refresh()
  }, [behind, router])

  return null
}
