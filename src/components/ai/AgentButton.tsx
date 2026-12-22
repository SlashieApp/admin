'use client'

import { Sparkles } from 'lucide-react'
import { usePathname } from 'next/navigation'

import { useAgent, useAgentState } from '@/lib/ai/agent'
import { AGENT_PATH } from '@/lib/ai/context'
import { isNavActive } from '@/lib/nav'

/** Opens the agent beside any page. Its own page has no need of it. */
export function AgentButton({ compact = false }: { compact?: boolean }) {
  const session = useAgent()
  const { open } = useAgentState()
  const pathname = usePathname()
  if (isNavActive(AGENT_PATH, pathname)) return null
  return (
    <button
      type="button"
      className={compact ? 'header-menu-btn' : 'btn agent-open'}
      aria-label={compact ? 'Ask the AI agent' : undefined}
      aria-expanded={open}
      onClick={() => (open ? session.close() : session.open())}
    >
      <Sparkles size={compact ? 20 : 16} aria-hidden />
      {compact ? null : 'Ask AI'}
    </button>
  )
}
