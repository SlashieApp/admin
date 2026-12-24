'use client'

import { Ellipsis } from 'lucide-react'
import { useRef, useState } from 'react'

import { ActionMenu, type MenuAction } from '@/components/ActionMenu'
import { Layer } from '@/components/Layer'

/** The round button with three dots, and the menu it opens. */
export function MoreMenu({
  label,
  actions,
  className,
  autoFocus,
}: {
  /** What it is more of, for a screen reader. */
  label: string
  actions: readonly MenuAction[]
  className?: string
  /** The page opens with something from this menu, which gives the focus back. */
  autoFocus?: boolean
}) {
  const button = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        ref={button}
        type="button"
        className={className ? `round ${className}` : 'round'}
        aria-label={label}
        aria-haspopup="dialog"
        aria-expanded={open}
        autoFocus={autoFocus}
        onClick={() => setOpen(true)}
      >
        <Ellipsis size={18} aria-hidden />
      </button>
      <Layer
        open={open}
        onClose={() => setOpen(false)}
        kind="menu"
        label={label}
        from={button}
      >
        <ActionMenu
          label={label}
          actions={actions}
          onDone={() => setOpen(false)}
        />
      </Layer>
    </>
  )
}
