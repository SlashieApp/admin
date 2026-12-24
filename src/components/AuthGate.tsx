'use client'

import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useRef } from 'react'

import { LoadError } from '@/components/LoadError'
import { QuickSearchProvider } from '@/components/QuickSearch'
import { BareShell, Shell } from '@/components/Shell'
import { AgentProvider } from '@/lib/ai/agent'
import { useAuth } from '@/lib/auth'
import { ADMIN_HOME } from '@/lib/nav'
import { pageAddress } from '@/lib/session'
import { WaitingProvider } from '@/lib/waitingCounts'

const SIGN_IN = '/login'
const PUBLIC_PATHS = new Set([SIGN_IN, '/forbidden'])

export function AuthGate({ children }: { children: React.ReactNode }) {
  const { user, loading, fault, logout, refresh } = useAuth()
  const pathname = usePathname()
  const router = useRouter()
  const isPublic = PUBLIC_PATHS.has(pathname)
  // Where signing in leads: to the page that was opened first. Once someone was
  // in it is Home, so that the next one does not land on their page.
  const landing = useRef<string | null>(null)

  useEffect(() => {
    if (loading || fault) return
    if (user) {
      if (pathname === SIGN_IN) router.replace(landing.current ?? ADMIN_HOME)
      else landing.current = ADMIN_HOME
    } else if (!isPublic) {
      landing.current ??= pageAddress(window.location)
      router.replace(SIGN_IN)
    }
  }, [fault, isPublic, loading, pathname, router, user])

  if (isPublic) return <>{children}</>

  if (fault) {
    return (
      <BareShell>
        <section className="stack">
          <header className="head">
            <h1>Slashie admin</h1>
          </header>
          <LoadError busy={loading} onRetry={() => void refresh()}>
            We could not check that you are signed in. {fault}
          </LoadError>
          <p className="meta">
            If that does not help,{' '}
            <button
              type="button"
              className="link-button inline-link"
              onClick={logout}
            >
              sign in again
            </button>
            .
          </p>
        </section>
      </BareShell>
    )
  }

  if (loading) {
    return (
      <BareShell>
        <p className="page-wait">Checking you are signed in…</p>
        <div className="stack" aria-hidden>
          <div className="skeleton-card" />
          <div className="skeleton-card" />
        </div>
      </BareShell>
    )
  }

  if (!user) {
    return (
      <BareShell>
        <p className="page-wait">Redirecting to sign in…</p>
      </BareShell>
    )
  }

  return (
    <WaitingProvider>
      <AgentProvider>
        <QuickSearchProvider>
          <Shell>{children}</Shell>
        </QuickSearchProvider>
      </AgentProvider>
    </WaitingProvider>
  )
}
