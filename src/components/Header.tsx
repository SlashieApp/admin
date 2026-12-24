import type { ReactNode, Ref } from 'react'

import { AgentButton } from '@/components/ai/AgentButton'
import { BackLink } from '@/components/BackLink'
import { SearchButton } from '@/components/QuickSearch'

/**
 * The top of a page: its name, what it is for, and what can be done with all of
 * it. On a phone it stays in view, with the search and Ask AI in it, as the menu
 * that has them elsewhere is not there. What was opened from a list has only Ask
 * AI, as its name can be long. So has a list with a search field of its own.
 */
export function Header({
  title,
  titleRef,
  back,
  hasSearch = false,
  actions,
  children,
}: {
  title: string
  /** For a page that has to know whether all of the title is seen (`useIsCut`). */
  titleRef?: Ref<HTMLHeadingElement>
  /** For what was opened from a list: where Back goes, and its name. */
  back?: { href: string; label: string; onBack?: () => void }
  /** The page has a search field of its own. */
  hasSearch?: boolean
  actions?: ReactNode
  /** What the page is for, in a sentence or two. */
  children?: ReactNode
}) {
  return (
    <>
      <header className={back ? 'head is-record' : 'head'}>
        {back ? <BackLink {...back} /> : null}
        <h1 ref={titleRef}>{title}</h1>
        {actions}
        <div className="head-tools">
          {back || hasSearch ? null : <SearchButton compact />}
          <AgentButton compact />
        </div>
      </header>
      {children ? <div className="lead">{children}</div> : null}
    </>
  )
}
