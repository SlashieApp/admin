import type { Metadata } from 'next'
import { Suspense } from 'react'

import { Wiki } from '@/components/Wiki'

export const metadata: Metadata = { title: 'Wiki' }

export default function WikiPage() {
  return (
    <Suspense fallback={<p className="muted">Loading the wiki…</p>}>
      <Wiki />
    </Suspense>
  )
}
