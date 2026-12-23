'use client'

import dynamic from 'next/dynamic'
import Link from 'next/link'

import { Header } from '@/components/Header'
import { PROVIDER_KEYS_PATH } from '@/lib/ai/context'

const AgentPanel = dynamic(() =>
  import('@/components/ai/AgentPanel').then((module) => module.AgentPanel),
)

/** The agent with the whole page to itself. The drawer shows the same chat. */
export function AgentPage() {
  return (
    <section className="agent-page">
      <Header
        title="Ask AI"
        actions={
          <Link href={PROVIDER_KEYS_PATH} className="btn">
            Provider keys
          </Link>
        }
      />
      <AgentPanel />
    </section>
  )
}
