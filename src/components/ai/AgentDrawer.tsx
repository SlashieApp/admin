'use client'

import { Maximize2, Sparkles, SquarePen, X } from 'lucide-react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useEffect, useLayoutEffect } from 'react'

import { useAgent, useAgentChat } from '@/lib/ai/agent'
import { AGENT_PATH } from '@/lib/ai/context'
import { backStep } from '@/lib/backStep'
import { rememberFocus } from '@/lib/focusBack'
import { PHONE } from '@/lib/frame'
import { useKeptFocus } from '@/lib/useKeptFocus'
import { useLayerLinks } from '@/lib/useLayerLinks'

// Loaded when the agent is first opened, so no page pays for it before.
const AgentPanel = dynamic(() =>
  import('@/components/ai/AgentPanel').then((module) => module.AgentPanel),
)

/**
 * The agent: beside the page where there is room, else over it. It is the same
 * element in both, so the chat stays when the window changes size.
 */
export function AgentDrawer({ beside }: { beside: boolean }) {
  const session = useAgent()
  const { messages, busy } = useAgentChat()
  // "New chat" goes away once it is pressed.
  const drawer = useKeptFocus<HTMLElement>()
  const onLink = useLayerLinks(session.close)

  // Focus goes in when the drawer opens, and back to where it was after. The
  // panel's own effects come later, and may give it to something in here.
  useLayoutEffect(() => {
    const box = drawer.current
    if (!box) return
    const giveBack = rememberFocus(box)
    box.focus()
    return giveBack
  }, [drawer])

  // Over the page it keeps the focus, and a phone's Back closes it.
  useEffect(() => {
    const box = drawer.current
    if (beside || !box) return
    if (!box.contains(document.activeElement)) box.focus()
    if (window.matchMedia(PHONE).matches) return backStep.cover(session.close)
  }, [beside, drawer, session])

  return (
    <aside
      ref={drawer}
      className="agent-drawer"
      role={beside ? undefined : 'dialog'}
      aria-modal={beside ? undefined : true}
      aria-label="Ask AI"
      tabIndex={-1}
      onKeyDown={(event) => {
        if (event.key === 'Escape') session.close()
      }}
      onClickCapture={beside ? undefined : onLink}
    >
      <div className="agent-drawer-head">
        <Sparkles size={18} aria-hidden />
        <h2>Ask AI</h2>
        {messages.length > 0 ? (
          <button
            type="button"
            className="round"
            aria-label="New chat"
            aria-disabled={busy === 'changing' || undefined}
            onClick={session.newChat}
          >
            <SquarePen size={18} aria-hidden />
          </button>
        ) : null}
        <Link
          href={AGENT_PATH}
          className="round"
          aria-label="Open Ask AI as a page"
        >
          <Maximize2 size={16} aria-hidden />
        </Link>
        <button
          type="button"
          className="round"
          aria-label="Close Ask AI"
          onClick={session.close}
        >
          <X size={18} aria-hidden />
        </button>
      </div>
      <AgentPanel />
    </aside>
  )
}
