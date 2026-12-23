import type { Metadata } from 'next'
import { Suspense } from 'react'

import { UsersTable } from '@/components/UsersTable'

export const metadata: Metadata = { title: 'People' }

export default function UsersPage() {
  return (
    <Suspense fallback={<p className="muted">Loading people…</p>}>
      <UsersTable />
    </Suspense>
  )
}
