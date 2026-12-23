import type { Metadata } from 'next'
import { Suspense } from 'react'

import { TasksTable } from '@/components/TasksTable'

export const metadata: Metadata = { title: 'Tasks' }

export default function TasksPage() {
  return (
    <Suspense fallback={<p className="muted">Loading tasks…</p>}>
      <TasksTable />
    </Suspense>
  )
}
