import type { ReactNode } from 'react'

import { AgentButton } from '@/components/ai/AgentButton'
import { BackLink } from '@/components/BackLink'
import { SearchButton } from '@/components/QuickSearch'

/**
 * The top of a page: its name, what it is for, and what can be done with all of
 * it. On a phone it stays in view, with the search and Ask AI in it, as the menu
 * that has them elsewhere is not there. What was opened from a list has only Ask
 * AI: its name can be long.
 */
export function Header({
  title,
  back,
  actions,
  children,
}: {
  title: string
  /** For what was opened from a list: where Back goes, and its name. */
  back?: { href: string; label: string }
  actions?: ReactNode
  /** What the page is for, in a sentence or two. */
  children?: ReactNode
}) {
  return (
    <>
      <header className={back ? 'head is-record' : 'head'}>
        {back ? <BackLink {...back} /> : null}
        <h1>{title}</h1>
        {actions}
        <div className="head-tools">
          {back ? null : <SearchButton compact />}
          <AgentButton compact />
        </div>
      </header>
      {children ? <div className="lead">{children}</div> : null}
    </>
  )
}
