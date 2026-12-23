import type { Metadata } from 'next'
import { Suspense } from 'react'

import { FeedbackInbox } from '@/components/FeedbackInbox'

export const metadata: Metadata = { title: 'Feedback' }

export default function FeedbackPage() {
  return (
    <Suspense fallback={<p className="muted">Loading feedback…</p>}>
      <FeedbackInbox />
    </Suspense>
  )
}
