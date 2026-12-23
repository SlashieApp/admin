import type { Metadata } from 'next'
import { Suspense } from 'react'

import { Inbox } from '@/components/Inbox'

export const metadata: Metadata = { title: 'Inbox' }

export default function FeedbackPage() {
  return (
    <Suspense fallback={<p className="muted">Loading the inbox…</p>}>
      <Inbox />
    </Suspense>
  )
}
