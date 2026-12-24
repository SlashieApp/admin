'use client'

import { SquarePen } from 'lucide-react'
import dynamic from 'next/dynamic'
import Link from 'next/link'

import { Header } from '@/components/Header'
import { useAgent, useAgentChat } from '@/lib/ai/agent'
import { PROVIDER_KEYS_PATH } from '@/lib/ai/context'
import { dropSecondPress } from '@/lib/doublePress'

const AgentPanel = dynamic(() =>
  import('@/components/ai/AgentPanel').then((module) => module.AgentPanel),
)

/** The agent with the whole page to itself. The drawer shows the same chat. */
export function AgentPage() {
  const session = useAgent()
  const { messages, busy } = useAgentChat()
  return (
    <section className="agent-page">
      <Header
        title="Ask AI"
        actions={
          messages.length > 0 ? (
            <button
              type="button"
              className="btn"
              aria-disabled={busy === 'changing' || undefined}
              onClick={() => {
                // The link to the keys takes its place.
                dropSecondPress(performance.now())
                session.newChat()
              }}
            >
              <SquarePen size={16} aria-hidden />
              New chat
            </button>
          ) : (
            <Link href={PROVIDER_KEYS_PATH} className="btn">
              Provider keys
            </Link>
          )
        }
      />
      <AgentPanel />
    </section>
  )
}
