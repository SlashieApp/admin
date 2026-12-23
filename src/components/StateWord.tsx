import type { ReactNode } from 'react'

import type { StateTone } from '@/lib/stateTone'

/** A state in words, with a dot to find it by in a long list. */
export function StateWord({
  tone,
  children,
}: {
  tone: StateTone
  children: ReactNode
}) {
  return <span className={`state is-${tone}`}>{children}</span>
}
