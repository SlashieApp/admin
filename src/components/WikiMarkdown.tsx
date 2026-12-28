import Link from 'next/link'
import Markdown, { type Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'

import { remarkWiki, type WikiLinks } from '@/lib/wikiMarkdown'

const COMPONENTS: Components = {
  a({ href, children }) {
    if (!href) return <span>{children}</span>
    if (href.startsWith('#')) return <a href={href}>{children}</a>
    if (href.startsWith('/')) return <Link href={href}>{children}</Link>
    return (
      <a href={href} target="_blank" rel="noopener noreferrer">
        {children}
      </a>
    )
  },
  // `remarkWiki` leaves none. One would tell another site who reads the page.
  img: ({ alt }) => <span>{alt}</span>,
  table: ({ children }) => (
    <div className="agent-table" role="region" aria-label="Table" tabIndex={0}>
      <table>{children}</table>
    </div>
  ),
}

/** On one line, such as a point in a list: without a paragraph round it. */
const INLINE: Components = { ...COMPONENTS, p: ({ children }) => <>{children}</> }

/**
 * A page of the wiki, or a line of one. HTML in it is left out, and it loads
 * nothing from anywhere.
 */
export function WikiMarkdown({
  text,
  links,
  inline = false,
}: {
  text: string
  links: WikiLinks
  inline?: boolean
}) {
  return (
    <Markdown
      skipHtml
      remarkPlugins={[remarkGfm, [remarkWiki, links]]}
      components={inline ? INLINE : COMPONENTS}
    >
      {text}
    </Markdown>
  )
}
