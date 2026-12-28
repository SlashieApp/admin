import type { Metadata } from 'next'
import { Suspense } from 'react'

import { Issues } from '@/components/Issues'

export const metadata: Metadata = { title: 'Issues' }

export default function IssuesPage() {
  return (
    <Suspense fallback={<p className="muted">Loading the issues…</p>}>
      <Issues />
    </Suspense>
  )
}
