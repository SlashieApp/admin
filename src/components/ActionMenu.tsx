'use client'

import type { LucideIcon } from 'lucide-react'
import Link from 'next/link'
import { Fragment } from 'react'

import { moveInMenu } from '@/lib/menuKeys'

export type MenuAction = {
  label: string
  icon: LucideIcon
  /** It is a link. One to a page of this panel starts with a slash. */
  href?: string
  /** Opens in a tab of its own. */
  outside?: boolean
  onChoose?: () => void
  /** A line comes before it. */
  apart?: boolean
  /** Red: it stops something. */
  danger?: boolean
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
          className: action.danger ? 'layer-row is-danger' : 'layer-row',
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
        return (
          <Fragment key={action.label}>
            {action.apart ? <hr className="layer-line" /> : null}
            {action.href?.startsWith('/') ? (
              <Link href={action.href} {...row}>
                {words}
              </Link>
            ) : action.href ? (
              <a
                href={action.href}
                target={action.outside ? '_blank' : undefined}
                rel={action.outside ? 'noreferrer' : undefined}
                {...row}
              >
                {words}
              </a>
            ) : (
              <button type="button" {...row}>
                {words}
              </button>
            )}
          </Fragment>
        )
      })}
    </div>
  )
}
