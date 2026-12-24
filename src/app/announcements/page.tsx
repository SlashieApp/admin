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
  return <AnnouncementComposer to={typeof to === 'string' ? to : ''} />
}
