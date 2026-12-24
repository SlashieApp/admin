'use client'

import { Sparkles } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

import { useAgent, useAgentState } from '@/lib/ai/agent'
import { AGENT_PATH } from '@/lib/ai/context'

/**
 * Opens the agent beside any page: a row in the menu, or a round button at the
 * top of a page on a phone. On its own page the row is the menu's open page.
 */
export function AgentButton({ compact = false }: { compact?: boolean }) {
  const session = useAgent()
  const { open } = useAgentState()
  const pathname = usePathname()
  const onItsPage = pathname === AGENT_PATH

  if (compact) {
    return onItsPage ? null : (
      <button
        type="button"
        className="round"
        aria-label="Ask AI"
        aria-expanded={open}
        onClick={session.open}
      >
        <Sparkles size={18} aria-hidden />
      </button>
    )
  }
  if (onItsPage) {
    return (
      <Link href={AGENT_PATH} className="menu-row" aria-current="page">
        <AskAi />
      </Link>
    )
  }
  return (
    <button
      type="button"
      className="menu-row"
      aria-expanded={open}
      onClick={open ? session.close : session.open}
    >
      <AskAi />
    </button>
  )
}

function AskAi() {
  return (
    <>
      <Sparkles size={18} aria-hidden />
      <span className="menu-label">Ask AI</span>
    </>
  )
}
