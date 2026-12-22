'use client'

import Link from 'next/link'
import Markdown, { type Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'

import { linkFor } from '@/lib/ai/chatView'

/**
 * An answer from the model. It may repeat what a user wrote, so it can load
 * nothing and lead nowhere: no pictures, and links only to pages of this panel.
 */
const COMPONENTS: Components = {
  a({ href, children }) {
    const inside = linkFor(href)
    return inside ? <Link href={inside}>{children}</Link> : <span>{children}</span>
  },
  img: ({ alt }) => <span>{alt}</span>,
  table: ({ children }) => (
    <div className="agent-table">
      <table>{children}</table>
    </div>
  ),
}

export function AgentMarkdown({ text }: { text: string }) {
  return (
    <Markdown remarkPlugins={[remarkGfm]} components={COMPONENTS}>
      {text}
    </Markdown>
  )
}
