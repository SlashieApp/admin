'use client'

import { usePathname, useRouter } from 'next/navigation'
import { useEffect } from 'react'

import { QuickSearchProvider } from '@/components/QuickSearch'
import { BareShell, Shell } from '@/components/Shell'
import { AgentProvider } from '@/lib/ai/agent'
import { useAuth } from '@/lib/auth'
import { ADMIN_HOME } from '@/lib/nav'
import { WaitingProvider } from '@/lib/waitingCounts'

const PUBLIC_PATHS = new Set(['/login', '/forbidden'])

export function AuthGate({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth()
  const pathname = usePathname()
  const router = useRouter()
  const isPublic = PUBLIC_PATHS.has(pathname)

  useEffect(() => {
    if (loading) return
    if (!user && !isPublic) {
      router.replace('/login')
    }
    if (user && pathname === '/login') {
      router.replace(ADMIN_HOME)
    }
  }, [isPublic, loading, pathname, router, user])

  if (isPublic) return <>{children}</>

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
