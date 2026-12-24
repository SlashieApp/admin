'use client'

import type { ReactNode } from 'react'

import { useKeptFocus } from '@/lib/useKeptFocus'

/**
 * Cards under each other: on the page of one person or one task ("record" in
 * globals.css), and on Home. Some of their buttons go away once they are pressed.
 */
export function RecordPart({
  className,
  children,
}: {
  className:
    | 'record-main'
    | 'record-beside'
    | 'record-more'
    | 'home-needs'
    | 'home-numbers'
    | 'home-did'
  children: ReactNode
}) {
  const part = useKeptFocus<HTMLDivElement>()
  return (
    <div ref={part} tabIndex={-1} className={className}>
      {children}
    </div>
  )
}
