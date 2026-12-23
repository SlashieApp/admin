import {
  ClipboardList,
  House,
  Inbox,
  KeyRound,
  Megaphone,
  Users,
  type LucideIcon,
} from 'lucide-react'

import {
  parseTaskListFilters,
  taskListPath,
  TASKS_PATH,
} from '@/lib/taskList'
import { parseUserListFilters } from '@/lib/userList'
import type { WaitingCounts, WaitingKind } from '@/lib/waiting'

export type NavItem = {
  href: string
  label: string
  icon: LucideIcon
  /** Shows how many of these wait, all together, beside the label. */
  waiting?: readonly WaitingKind[]
  /** Other pages that belong to it. */
  also?: readonly string[]
}

/** Where admin opens. */
export const ADMIN_HOME = '/dashboard'

/** What staff open every day. On a phone it is the bar at the bottom, so four at most. */
export const DAILY_NAV: readonly NavItem[] = [
  { href: ADMIN_HOME, label: 'Home', icon: House },
  {
    href: '/reports',
    label: 'Inbox',
    icon: Inbox,
    waiting: ['reports', 'checks', 'feedback'],
    also: ['/feedback'],
  },
  { href: TASKS_PATH, label: 'Tasks', icon: ClipboardList },
  { href: '/users', label: 'People', icon: Users },
]

/** The rest. On a phone it is behind More. A new page is one line here. */
export const MORE_NAV: readonly NavItem[] = [
  { href: '/announcements', label: 'Announcements', icon: Megaphone },
  { href: '/ai-keys', label: 'AI keys', icon: KeyRound },
]

/**
 * The open page as the menu sees it. The workers who wait for a check are a
 * filter of People, and one of the three lists of the Inbox.
 */
export function navPath(
  pathname: string,
  params: Pick<URLSearchParams, 'get'>,
): string {
  const isCheckList =
    pathname === '/users' && parseUserListFilters(params).rtw === 'waiting'
  return isCheckList ? '/reports/checks' : pathname
}

export function isNavActive(href: string, pathname: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`)
}

/** Whether the open page is this entry's, or one that belongs to it. */
export function isOpenItem(item: NavItem, pathname: string): boolean {
  return [item.href, ...(item.also ?? [])].some((href) =>
    isNavActive(href, pathname),
  )
}

export function waitingFor(item: NavItem, counts: WaitingCounts | null): number {
  if (!item.waiting || !counts) return 0
  return item.waiting.reduce((sum, kind) => sum + counts[kind], 0)
}

/**
 * Where `/` goes. The task list lived there until FE-699, so a saved link that
 * carries its filters still opens the same list.
 */
export function rootPath(params: Pick<URLSearchParams, 'get'>): string {
  const tasks = taskListPath(parseTaskListFilters(params))
  return tasks === TASKS_PATH ? ADMIN_HOME : tasks
}
