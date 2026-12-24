import type { Metadata } from 'next'

import { AnnouncementComposer } from '@/components/AnnouncementComposer'

export const metadata: Metadata = { title: 'Announcements' }

export default async function AnnouncementsPage({
  searchParams,
}: {
  /** `to`: the user id it is for, from that person's page. */
  searchParams: Promise<{ to?: string | string[] }>
}) {
  const { to } = await searchParams
  const ids = typeof to === 'string' ? to : ''
  // A link for someone else starts another announcement.
  return <AnnouncementComposer key={ids} to={ids} />
}
