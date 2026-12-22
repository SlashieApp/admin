'use client'

import { X } from 'lucide-react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef } from 'react'

import { useAgent, useAgentState } from '@/lib/ai/agent'
import { AGENT_PATH } from '@/lib/ai/context'
import { isNavActive } from '@/lib/nav'

// Loaded when the agent is first opened, so no page pays for it before.
const AgentPanel = dynamic(() =>
  import('@/components/ai/AgentPanel').then((module) => module.AgentPanel),
)

/** On a phone the drawer covers the whole page. */
function coversPage(): boolean {
  return window.matchMedia('(max-width: 767px)').matches
}

/** The agent over the right side of any page, or over all of a phone. */
export function AgentDrawer() {
  const session = useAgent()
  const { open } = useAgentState()
  const pathname = usePathname()
  const lastPath = useRef(pathname)

  // Going to another page, Back included, is no use while that page is covered.
  useEffect(() => {
    if (lastPath.current === pathname) return
    lastPath.current = pathname
    if (coversPage()) session.close()
  }, [pathname, session])

  // Its own page shows the same chat.
  return open && !isNavActive(AGENT_PATH, pathname) ? <OpenDrawer /> : null
}

function OpenDrawer() {
  const session = useAgent()
  const drawer = useRef<HTMLElement>(null)

  // Focus goes in when the drawer opens, and back to where it was after.
  useEffect(() => {
    const before = document.activeElement
    drawer.current?.focus()
    return () => {
      if (before instanceof HTMLElement && before.isConnected) before.focus()
    }
  }, [])

  return (
    <aside
      ref={drawer}
      className="agent-drawer"
      role="dialog"
      tabIndex={-1}
      aria-label="AI agent"
      onKeyDown={(event) => {
        if (event.key === 'Escape') session.close()
      }}
      onClick={({ target }) => {
        // A link can lead to the very page underneath, so the path stays the same.
        if (target instanceof Element && target.closest('a') && coversPage()) {
          session.close()
        }
      }}
    >
      <div className="agent-drawer-head">
        <h2>AI agent</h2>
        <Link href={AGENT_PATH} className="table-link">
          Open as a page
        </Link>
        <button
          type="button"
          className="agent-close"
          aria-label="Close the AI agent"
          onClick={session.close}
        >
          <X size={20} aria-hidden />
        </button>
      </div>
      <AgentPanel />
    </aside>
  )
}
