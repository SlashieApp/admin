'use client'

import type { MeQuery } from '@codegen/schema'
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react'

import { Me } from '@/graphql/operations'
import { isSlashieAdminEmail } from '@/lib/adminEmail'
import { apolloClient } from '@/lib/apollo'
import { clearAuthToken, getAuthToken, setAuthToken } from '@/lib/authCookie'
import { graphqlErrorMessage } from '@/lib/graphqlErrors'
import { inboxDrafts } from '@/lib/inboxDrafts'
import { listMemory } from '@/lib/listMemory'
import { isSessionOver } from '@/lib/session'

export type AdminUser = {
  id: string
  email: string
  name?: string | null
}

type AuthContextValue = {
  user: AdminUser | null
  loading: boolean
  /** Why it could not be asked who is there. The session is kept, so it can be asked again. */
  fault: string | null
  loginWithApolloToken: (token: string) => Promise<AdminUser>
  logout: () => void
  /** Asks who is there. */
  refresh: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

/** Nothing that was read for one person is left for the next. */
async function forgetSession() {
  clearAuthToken()
  listMemory.forget()
  inboxDrafts.forget()
  await apolloClient.clearStore()
}

function toAdminUser(me: MeQuery['me'] | null | undefined): AdminUser | null {
  if (!me?.id || !me.email) return null
  if (!isSlashieAdminEmail(me.email)) return null
  return {
    id: me.id,
    email: me.email,
    name: me.profile?.name ?? null,
  }
}

async function fetchMe(): Promise<AdminUser | null> {
  const result = await apolloClient.query<MeQuery>({
    query: Me,
    fetchPolicy: 'network-only',
  })
  return toAdminUser(result.data?.me)
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AdminUser | null>(null)
  const [loading, setLoading] = useState(true)
  const [fault, setFault] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    await Promise.resolve()
    let next: AdminUser | null = null
    let problem: string | null = null
    if (getAuthToken()) {
      setLoading(true)
      try {
        next = await fetchMe()
        if (!next) await forgetSession()
      } catch (err) {
        if (isSessionOver(err)) await forgetSession()
        else problem = graphqlErrorMessage(err)
      }
    }
    setUser(next)
    setFault(problem)
    setLoading(false)
  }, [])

  useEffect(() => {
    async function boot() {
      await refresh()
    }
    void boot()
  }, [refresh])

  const loginWithApolloToken = useCallback(async (token: string) => {
    setAuthToken(token)
    const next = await fetchMe()
    if (!next) {
      await forgetSession()
      throw new Error('NOT_ADMIN')
    }
    setUser(next)
    setFault(null)
    setLoading(false)
    return next
  }, [])

  const logout = useCallback(() => {
    void forgetSession()
    setUser(null)
    setFault(null)
  }, [])

  const value = useMemo(
    () => ({ user, loading, fault, loginWithApolloToken, logout, refresh }),
    [user, loading, fault, loginWithApolloToken, logout, refresh],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
