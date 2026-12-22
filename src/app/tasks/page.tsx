import { Suspense } from 'react'

import { TasksTable } from '@/components/TasksTable'

export default function TasksPage() {
  return (
    <Suspense fallback={<p className="muted">Loading tasks…</p>}>
      <TasksTable />
    </Suspense>
  )
}
