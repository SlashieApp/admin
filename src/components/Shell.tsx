'use client'

import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'

import { AgentDrawer } from '@/components/ai/AgentDrawer'
import { UpdateQuestion } from '@/components/NewVersion'
import { BareMenu, BottomBar, SideMenu } from '@/components/SideMenu'
import { NOTICES_ID } from '@/components/UndoNotice'
import { useAgent, useIsAgentOpen } from '@/lib/ai/agent'
import { AGENT_PATH } from '@/lib/ai/context'
import { backStep } from '@/lib/backStep'
import { readFolded, saveFolded } from '@/lib/foldedMenu'
import { AGENT_BESIDE } from '@/lib/frame'
import { watchKeyboard } from '@/lib/keyboard'
import { useNewVersion } from '@/lib/newVersion'
import { useMediaQuery } from '@/lib/useMediaQuery'
import { usePrefersReducedMotion } from '@/lib/usePrefersReducedMotion'

const MAIN_ID = 'main-content'

/**
 * The frame round every page: the menu, the page, and Ask AI beside it or over
 * it. The styles decide its shape from the window ("The frame" in globals.css).
 */
export function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const session = useAgent()
  const open = useIsAgentOpen()
  const hasRoom = useMediaQuery(AGENT_BESIDE)
  const reduceMotion = usePrefersReducedMotion()
  const main = useRef<HTMLElement>(null)
  // Drawn in the browser only, once it is known who is there, so it can be read.
  const [folded, setFolded] = useState(readFolded)
  const isBehind = useNewVersion()
  const [asksUpdate, setAsksUpdate] = useState(false)
  const onUpdate = isBehind ? () => setAsksUpdate(true) : undefined

  // Its own page shows the same chat.
  const agent = open && pathname !== AGENT_PATH
  const covered = agent && !hasRoom

  useEffect(watchKeyboard, [])

  useEffect(() => {
    window.addEventListener('popstate', backStep.moved)
    return () => window.removeEventListener('popstate', backStep.moved)
  }, [])

  // Going to another page, Back included, is no use while that page is covered.
  const lastPath = useRef(pathname)
  useEffect(() => {
    if (lastPath.current === pathname) return
    lastPath.current = pathname
    if (covered) session.close()
  }, [pathname, covered, session])

  function fold() {
    const before = main.current?.getBoundingClientRect().left ?? 0
    flushSync(() => setFolded(!folded))
    saveFolded(!folded)
    const page = main.current
    if (!page || reduceMotion) return
    // The page has its new width at once, and glides to its new place.
    const moved = before - page.getBoundingClientRect().left
    page.animate(
      [{ transform: `translateX(${moved}px)` }, { transform: 'none' }],
      { duration: 320, easing: 'cubic-bezier(0.65, 0, 0.25, 1)' },
    )
  }

  return (
    <div
      className="shell"
      data-agent={agent ? (hasRoom ? 'beside' : 'over') : undefined}
      data-folded={folded || undefined}
      onClick={(event) => {
        // What is covered takes no press, so a press on it lands here. So does
        // the end of a double click on what opened Ask AI.
        const outside = event.target === event.currentTarget
        if (covered && outside && event.detail <= 1) session.close()
      }}
    >
      <SkipLink inert={covered} />
      <SideMenu
        inert={covered}
        folded={folded}
        onFold={fold}
        onUpdate={onUpdate}
      />
      <main
        ref={main}
        id={MAIN_ID}
        className="main"
        tabIndex={-1}
        inert={covered}
      >
        <div className="page">{children}</div>
      </main>
      {agent ? <AgentDrawer beside={hasRoom} /> : null}
      <BottomBar inert={covered} onUpdate={onUpdate} />
      <div
        id={NOTICES_ID}
        className="notice-region"
        role="status"
        inert={covered}
      >
        {isBehind ? (
          <p className="visually-hidden">
            A new version is ready. Update is in the menu.
          </p>
        ) : null}
      </div>
      <UpdateQuestion
        open={asksUpdate}
        onClose={() => setAsksUpdate(false)}
      />
    </div>
  )
}

/** The frame before it is known who is there. */
export function BareShell({ children }: { children: ReactNode }) {
  return (
    <div className="shell">
      <SkipLink />
      <BareMenu />
      <main id={MAIN_ID} className="main" tabIndex={-1}>
        <div className="page">{children}</div>
      </main>
    </div>
  )
}

function SkipLink({ inert }: { inert?: boolean }) {
  return (
    <a className="skip-link" href={`#${MAIN_ID}`} inert={inert}>
      Skip to main content
    </a>
  )
}
