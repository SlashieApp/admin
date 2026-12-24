import { displayName, type Named } from '@/lib/dossier'

/**
 * The page was four tabs once. Links to them are in chats and in people's
 * notes, and each still leads to its part: `admin` was the form to edit it.
 */
export const TASK_DOSSIER_TABS = [
  'overview',
  'quotes',
  'activity',
  'admin',
] as const

export type TaskDossierTab = (typeof TASK_DOSSIER_TABS)[number]

export function parseTaskDossierTab(
  value: string | null | undefined,
): TaskDossierTab {
  return TASK_DOSSIER_TABS.includes(value as TaskDossierTab)
    ? (value as TaskDossierTab)
    : 'overview'
}

export function taskDossierPath(
  taskId: string,
  tab: TaskDossierTab = 'overview',
): string {
  if (tab === 'overview') return `/tasks/${taskId}`
  return `/tasks/${taskId}?tab=${tab}`
}

export type TaskPerson = { name: string; isDisabled: boolean }

/**
 * Everyone on a task by their user id: who posted it, and the workers who
 * quoted. A booking and the log name them by that id only.
 */
export function peopleOnTask({
  poster,
  workers,
  quotes,
}: {
  poster?: (Named & { disabled?: boolean | null }) | null
  workers: readonly Named[]
  quotes: readonly { worker?: Named | null; workerSuspended: boolean }[]
}): Map<string, TaskPerson> {
  const people = new Map<string, TaskPerson>()
  for (const worker of workers) {
    if (!worker.userId) continue
    const email = worker.user?.email
    people.set(worker.userId, {
      name: displayName({ ...worker, email, id: worker.userId }),
      isDisabled: false,
    })
  }
  for (const { worker, workerSuspended } of quotes) {
    if (!worker?.id) continue
    people.set(worker.id, {
      name: people.get(worker.id)?.name ?? displayName(worker),
      isDisabled: workerSuspended,
    })
  }
  if (poster?.id) {
    people.set(poster.id, {
      name: displayName(poster),
      isDisabled: Boolean(poster.disabled),
    })
  }
  return people
}
