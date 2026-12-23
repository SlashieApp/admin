import type { Metadata } from 'next'
import { Suspense } from 'react'

import { ReportsInbox } from '@/components/ReportsInbox'

export const metadata: Metadata = { title: 'Reports' }

export default function ReportsPage() {
  return (
    <Suspense fallback={<p className="muted">Loading reports…</p>}>
      <ReportsInbox />
    </Suspense>
  )
}
