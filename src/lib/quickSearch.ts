import type {
  AdminFindPeopleQuery,
  AdminFindTasksQuery,
} from '@codegen/schema'
import { KeyRound, Sparkles, type LucideIcon } from 'lucide-react'

import { displayName } from '@/lib/dossier'
import { AGENT_PATH, PROVIDER_KEYS_PATH } from '@/lib/ai/context'
import { DAILY_NAV, MORE_NAV } from '@/lib/nav'
import { isTaskSuspended } from '@/lib/suspension'
import { TASKS_PATH, taskStatusLabel } from '@/lib/taskList'

/** Something the search can open. */
export type Hit = {
  kind: 'person' | 'task' | 'page'
  /** Of the person or the task. A page has none. */
  id?: string
  href: string
  title: string
  detail?: string
  /** A word or two at the end of the row. */
  mark?: string
  /** A page has its own. */
  icon?: LucideIcon
}

/** How many people, and how many tasks. More than that is for the lists. */
export const HITS_SHOWN = 5

/** How many of the last opened are kept, in this tab's memory only. */
const OPENED_KEPT = 5

type FoundPerson = AdminFindPeopleQuery['adminUsers']['items'][number]
type FoundTask = AdminFindTasksQuery['adminTasks']['items'][number]

export function personHit(
  user: Pick<FoundPerson, 'id' | 'email' | 'disabled'> & {
    profile?: { name?: string | null } | null
    worker?: object | null
  },
): Hit {
  const title = displayName(user)
  return {
    kind: 'person',
    id: user.id,
    href: `/users/${user.id}`,
    title,
    detail: title === user.email ? undefined : user.email,
    mark: user.disabled ? 'Disabled' : user.worker ? 'Worker' : undefined,
  }
}

export function taskHit(
  task: Pick<
    FoundTask,
    'id' | 'title' | 'status' | 'categories' | 'suspension'
  > & { poster?: Parameters<typeof displayName>[0] },
): Hit {
  const who = task.poster ? displayName(task.poster) : ''
  return {
    kind: 'task',
    id: task.id,
    href: `${TASKS_PATH}/${task.id}`,
    title: task.title,
    detail:
      [task.categories.join(', '), who].filter(Boolean).join(' · ') || undefined,
    mark: isTaskSuspended(task.suspension)
      ? 'Suspended'
      : taskStatusLabel(task.status),
  }
}

const PAGES: Hit[] = [
  ...[...DAILY_NAV, ...MORE_NAV].map(({ label, href, icon }) => ({
    title: label,
    href,
    icon,
  })),
  { title: 'Ask AI', href: AGENT_PATH, icon: Sparkles },
  { title: 'Provider keys', href: PROVIDER_KEYS_PATH, icon: KeyRound },
].map((page) => ({ kind: 'page' as const, ...page }))

/** The panel's own pages with these letters in their name. All of them for none. */
export function pageHits(text: string): Hit[] {
  const wanted = text.trim().toLowerCase()
  return PAGES.filter((page) => page.title.toLowerCase().includes(wanted))
}

/** The newest first, and nothing twice. */
export function withOpened(list: readonly Hit[], hit: Hit): Hit[] {
  return [hit, ...list.filter((other) => other.href !== hit.href)].slice(
    0,
    OPENED_KEPT,
  )
}

/** The row an arrow key goes to: round again at either end. */
export function nextRow(row: number, rows: number, key: string): number {
  if (rows === 0) return 0
  if (key === 'ArrowDown') return (row + 1) % rows
  if (key === 'ArrowUp') return (row - 1 + rows) % rows
  return row
}
