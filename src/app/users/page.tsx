import type { Metadata } from 'next'
import { Suspense } from 'react'

import { UsersTable } from '@/components/UsersTable'

export const metadata: Metadata = { title: 'Users' }

export default function UsersPage() {
  return (
    <Suspense fallback={<p className="muted">Loading users…</p>}>
      <UsersTable />
    </Suspense>
  )
}
