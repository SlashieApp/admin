'use client'

import type { LucideIcon } from 'lucide-react'

import { moveInMenu } from '@/lib/menuKeys'

export type MenuAction = {
  label: string
  icon: LucideIcon
  /** It is a link. `outside`: to a page that is not this panel. */
  href?: string
  outside?: boolean
  onChoose?: () => void
}

/** What is in a `Layer` of the kind `menu`: things to do. */
export function ActionMenu({
  label,
  actions,
  onDone,
}: {
  label: string
  actions: readonly MenuAction[]
  /** One was chosen, so the menu can close. */
  onDone: () => void
}) {
  return (
    <div
      role="menu"
      aria-label={label}
      onKeyDown={(event) => moveInMenu(event, '[role=menuitem]')}
    >
      {actions.map((action, index) => {
        const row = {
          role: 'menuitem',
          tabIndex: index === 0 ? 0 : -1,
          'data-autofocus': index === 0 || undefined,
          className: 'layer-row',
          onClick: () => {
            onDone()
            action.onChoose?.()
          },
        }
        const words = (
          <>
            <action.icon size={18} aria-hidden />
            <span className="layer-row-words">{action.label}</span>
          </>
        )
        if (!action.href) {
          return (
            <button key={action.label} type="button" {...row}>
              {words}
            </button>
          )
        }
        return (
          <a
            key={action.label}
            href={action.href}
            target={action.outside ? '_blank' : undefined}
            rel={action.outside ? 'noreferrer' : undefined}
            {...row}
          >
            {words}
          </a>
        )
      })}
    </div>
  )
}
