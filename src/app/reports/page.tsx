import type { Metadata } from 'next'

import { ProgressReports } from '@/components/ProgressReports'

export const metadata: Metadata = { title: 'Reports' }

export default function ReportsPage() {
  return <ProgressReports />
}
