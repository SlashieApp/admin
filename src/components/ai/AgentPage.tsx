'use client'

import dynamic from 'next/dynamic'
import Link from 'next/link'

const AgentPanel = dynamic(() =>
  import('@/components/ai/AgentPanel').then((module) => module.AgentPanel),
)

/** The agent with the whole page to itself. The drawer shows the same chat. */
export function AgentPage() {
  return (
    <section className="agent-page">
      <div className="agent-page-head">
        <h1>AI agent</h1>
        <Link href="/ai/keys" className="btn">
          Provider keys
        </Link>
      </div>
      <AgentPanel />
    </section>
  )
}
