'use client'

import { Sparkles } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

import { useAgent, useAgentState } from '@/lib/ai/agent'
import { AGENT_PATH } from '@/lib/ai/context'
import { isNavActive } from '@/lib/nav'

/**
 * Opens the agent beside any page: a row in the menu, or a round button at the
 * top of a page on a phone. On its own pages the row leads to the chat.
 */
export function AgentButton({ compact = false }: { compact?: boolean }) {
  const session = useAgent()
  const { open } = useAgentState()
  const pathname = usePathname()
  const onItsPages = isNavActive(AGENT_PATH, pathname)

  if (compact) {
    return onItsPages ? null : (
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
  if (onItsPages) {
    return (
      <Link
        href={AGENT_PATH}
        className="menu-row"
        aria-current={pathname === AGENT_PATH ? 'page' : 'true'}
      >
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
