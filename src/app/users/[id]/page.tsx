import type { Metadata } from 'next'
import { Suspense } from 'react'

import { UserDetail } from '@/components/UserDetail'

export const metadata: Metadata = { title: 'Person' }

export default async function UserPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return (
    <Suspense fallback={<p className="page-wait">Loading person…</p>}>
      <UserDetail key={id} userId={id} />
    </Suspense>
  )
}
