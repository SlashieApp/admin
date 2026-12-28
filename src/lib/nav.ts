import {
  BookOpen,
  ChartNoAxesGantt,
  CircleDot,
  ClipboardList,
  House,
  Inbox,
  KeyRound,
  Megaphone,
  Users,
  type LucideIcon,
} from 'lucide-react'

import { AI_KEYS_PATH, PROVIDER_KEYS_PATH } from '@/lib/ai/context'
import { INBOX_PATHS } from '@/lib/inboxAddress'
import { ISSUES_PATH } from '@/lib/issues'
import { REPORTS_PATH } from '@/lib/progress'
import {
  parseTaskListFilters,
  taskListPath,
  TASKS_PATH,
} from '@/lib/taskList'
import type { WaitingCounts, WaitingKind } from '@/lib/waiting'
import { WIKI_PATH } from '@/lib/wiki'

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
    href: INBOX_PATHS.all,
    label: 'Inbox',
    icon: Inbox,
    waiting: ['reports', 'checks', 'feedback'],
    // A tab of the Inbox each.
    also: [INBOX_PATHS.reports, INBOX_PATHS.checks, INBOX_PATHS.feedback],
  },
  { href: TASKS_PATH, label: 'Tasks', icon: ClipboardList },
  { href: '/users', label: 'People', icon: Users },
]

/** The rest. On a phone it is behind More. A new page is one line here. */
export const MORE_NAV: readonly NavItem[] = [
  { href: '/announcements', label: 'Announcements', icon: Megaphone },
  { href: REPORTS_PATH, label: 'Reports', icon: ChartNoAxesGantt },
  { href: WIKI_PATH, label: 'Wiki', icon: BookOpen },
  { href: ISSUES_PATH, label: 'Issues', icon: CircleDot },
  {
    href: AI_KEYS_PATH,
    label: 'AI keys',
    icon: KeyRound,
    also: [PROVIDER_KEYS_PATH],
  },
]

/** Whether the open page is this entry's, or one that belongs to it. */
export function isOpenItem(item: NavItem, pathname: string): boolean {
  return [item.href, ...(item.also ?? [])].some(
    (href) => pathname === href || pathname.startsWith(`${href}/`),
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
