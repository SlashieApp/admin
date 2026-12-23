import type { Metadata } from 'next'

import { UserDetail } from '@/components/UserDetail'

export const metadata: Metadata = { title: 'Person' }

export default async function UserPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return <UserDetail key={id} userId={id} />
}
