'use client'

import { ApolloProvider } from '@apollo/client/react'
import { useEffect } from 'react'

import { apolloClient } from '@/lib/apollo'
import { AuthProvider } from '@/lib/auth'
import { watchVersion } from '@/lib/newVersion'
import { startOfflineWorker } from '@/lib/offlineWorker'

export function Providers({ children }: { children: React.ReactNode }) {
  useEffect(startOfflineWorker, [])
  useEffect(watchVersion, [])

  return (
    <ApolloProvider client={apolloClient}>
      <AuthProvider>{children}</AuthProvider>
    </ApolloProvider>
  )
}
