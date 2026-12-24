'use client'

import { ChevronDown } from 'lucide-react'
import { useRouter } from 'next/navigation'
import {
  useEffect,
  useOptimistic,
  useRef,
  useState,
  type ReactNode,
} from 'react'

import { ChoiceMenu } from '@/components/ChoiceMenu'
import { Layer } from '@/components/Layer'
import { LoadError } from '@/components/LoadError'
import { useAgentChanges } from '@/lib/ai/agent'
import { backStep } from '@/lib/backStep'
import {
  ADMIN_OPS_RANGES,
  parseAdminOpsRange,
  periodLabel,
  periodPath,
  type AdminOpsRange,
} from '@/lib/opsRange'
import { useServerTransition } from '@/lib/useServerTransition'
import { sameCounts, type WaitingCounts } from '@/lib/waiting'
import { useWaiting } from '@/lib/waitingCounts'

/** The period the numbers cover. The page stays where it is. */
export function PeriodButton({ range }: { range: AdminOpsRange }) {
  const router = useRouter()
  const button = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const [isChanging, startChange] = useServerTransition()
  const [shown, setShown] = useOptimistic(range)

  function choose(next: AdminOpsRange) {
    if (next === shown) {
      setOpen(false)
      return
    }
    // On a phone the menu holds a step for Back. The new period takes its place:
    // taking that step back would stop the router on its way.
    const held = backStep.follow()
    setOpen(false)
    startChange(() => {
      setShown(next)
      router[held ? 'replace' : 'push'](periodPath(next), { scroll: false })
    })
  }

  return (
    <>
      <button
        ref={button}
        type="button"
        className={isChanging ? 'chip is-changing' : 'chip'}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        <span className="chip-words">
          <span className="visually-hidden">Period: </span>
          {periodLabel(shown)}
        </span>
        <ChevronDown size={15} aria-hidden />
      </button>
      <span role="status" className="visually-hidden">
        {isChanging ? 'Loading…' : ''}
      </span>
      <Layer
        open={open}
        onClose={() => setOpen(false)}
        kind="menu"
        label="Period"
        from={button}
      >
        <ChoiceMenu
          label="Period"
          groups={[
            {
              label: 'Period',
              value: shown,
              options: ADMIN_OPS_RANGES,
              onChoose: (value) => choose(parseAdminOpsRange(value)),
            },
          ]}
        />
      </Layer>
    </>
  )
}

/** Why a part of the page is not here. What did load stays while it is asked again. */
export function RetryLoad({ children }: { children: ReactNode }) {
  const router = useRouter()
  const [isAsking, startAsking] = useServerTransition()
  return (
    <LoadError
      busy={isAsking}
      onRetry={() => startAsking(() => router.refresh())}
    >
      {children}
    </LoadError>
  )
}

/**
 * Back shows this page as it was left. It is loaded again when the counts in the
 * menu have moved on since, so the two never say different things, and when the
 * assistant has changed something.
 */
export function RefreshWhenBehind({
  counts,
}: {
  counts: Partial<WaitingCounts>
}) {
  const router = useRouter()
  const [, startLoading] = useServerTransition()
  const { counts: now } = useWaiting()
  const isBehind = now !== null && !sameCounts(counts, now)
  const changes = useAgentChanges()
  const seenChanges = useRef(changes)

  useEffect(() => {
    if (isBehind) startLoading(() => router.refresh())
  }, [isBehind, now, router, startLoading])

  useEffect(() => {
    if (changes === seenChanges.current) return
    seenChanges.current = changes
    startLoading(() => router.refresh())
  }, [changes, router, startLoading])

  return null
}
