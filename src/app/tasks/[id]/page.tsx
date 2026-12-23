import type { Metadata } from 'next'
import { Suspense } from 'react'

import { TaskDossier } from '@/components/TaskDossier'

export const metadata: Metadata = { title: 'Task' }

export default async function TaskPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return (
    <Suspense fallback={<p className="muted">Loading task dossier…</p>}>
      <TaskDossier key={id} taskId={id} />
    </Suspense>
  )
}
