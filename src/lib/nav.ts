import {
  parseTaskListFilters,
  taskListPath,
  TASKS_PATH,
} from '@/lib/taskList'
import type { WaitingKind } from '@/lib/waiting'

export type NavItem = {
  href: string
  label: string
  /** Shows how many of these are waiting beside the label. */
  waiting?: WaitingKind
}

/** The menu, in order. A new page is one line here. */
export const ADMIN_NAV: readonly NavItem[] = [
  { href: '/dashboard', label: 'Dashboard' },
  { href: TASKS_PATH, label: 'Tasks' },
  { href: '/users', label: 'Users', waiting: 'checks' },
  { href: '/reports', label: 'Reports', waiting: 'reports' },
  { href: '/feedback', label: 'Feedback', waiting: 'feedback' },
  { href: '/announcements', label: 'Announcements' },
  { href: '/ai', label: 'AI agent' },
  { href: '/ai-keys', label: 'AI keys' },
]

/** Where admin opens. */
export const ADMIN_HOME = '/dashboard'

export function isNavActive(href: string, pathname: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`)
}

/**
 * Where `/` goes. The task list lived there until FE-699, so a saved link that
 * carries its filters still opens the same list.
 */
export function rootPath(params: Pick<URLSearchParams, 'get'>): string {
  const tasks = taskListPath(parseTaskListFilters(params))
  return tasks === TASKS_PATH ? ADMIN_HOME : tasks
}
