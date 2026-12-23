import type { Metadata } from 'next'

import { NotAnAdmin } from '@/components/NotAnAdmin'

export const metadata: Metadata = { title: 'Not an admin' }

export default function ForbiddenPage() {
  return <NotAnAdmin />
}
