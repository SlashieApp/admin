import type { Metadata } from 'next'

import { AnnouncementComposer } from '@/components/AnnouncementComposer'

export const metadata: Metadata = { title: 'Announcements' }

export default function AnnouncementsPage() {
  return <AnnouncementComposer />
}
