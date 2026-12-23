import {
  parseFeedbackCategory,
  type FeedbackCategory,
  type FeedbackStatus,
} from '@/lib/feedback'
import {
  parseReportTargetType,
  type ReportStatus,
  type ReportTargetType,
} from '@/lib/reports'
import type { WaitingKind } from '@/lib/waiting'

/** A kind of work, or all three together. */
export type InboxTab = 'all' | WaitingKind

/** New, or seen but not finished, or settled. */
export type InboxShow = 'waiting' | 'reviewed' | 'settled'

/** One way to settle something. Only a link asks for it, such as an old one. */
export type SettledStatus = Extract<
  ReportStatus | FeedbackStatus,
  'ACTIONED' | 'REPLIED' | 'DISMISSED'
>

/** What the Inbox shows. All of it is in the address, so a link can show it. */
export type InboxView = {
  tab: InboxTab
  show: InboxShow
  status: SettledStatus | null
  /** Only reports about this. */
  about: ReportTargetType | null
  /** Only feedback of this category. */
  category: FeedbackCategory | null
  /** The key of the open item (`itemKey`). */
  open: string | null
}

/**
 * Each tab has the address it had as a page of its own. They are all the same
 * page now, so going from one to the other asks nothing of the web server.
 */
export const INBOX_PATHS: Record<InboxTab, string> = {
  all: '/inbox',
  reports: '/reports',
  checks: '/checks',
  feedback: '/feedback',
}

const TABS = Object.keys(INBOX_PATHS) as InboxTab[]

const KINDS: readonly WaitingKind[] = ['reports', 'checks', 'feedback']

const SETTLED_BY: Record<InboxTab, readonly SettledStatus[]> = {
  all: [],
  reports: ['ACTIONED', 'DISMISSED'],
  checks: [],
  feedback: ['REPLIED', 'DISMISSED'],
}

type Params = Pick<URLSearchParams, 'get'>

export function parseInboxView(pathname: string, params: Params): InboxView {
  const tab = TABS.find((one) => INBOX_PATHS[one] === pathname) ?? 'all'
  const asked = params.get('status')
  const status = SETTLED_BY[tab].find((one) => one === asked) ?? null
  return {
    tab,
    status,
    show:
      status || asked === 'SETTLED'
        ? 'settled'
        : asked === 'REVIEWED' && tab !== 'checks'
          ? 'reviewed'
          : 'waiting',
    about:
      tab === 'reports' ? parseReportTargetType(params.get('targetType')) : null,
    category:
      tab === 'feedback' ? parseFeedbackCategory(params.get('category')) : null,
    open: openItem(tab, params),
  }
}

function openItem(tab: InboxTab, params: Params): string | null {
  const id = params.get('id')?.trim()
  const asked = params.get('kind')
  const kind = tab === 'all' ? KINDS.find((one) => one === asked) : tab
  return id && kind ? `${kind}:${id}` : null
}

/** The other way round. What is not said is as it is when the Inbox opens. */
export function inboxPath(view: Partial<InboxView> = {}): string {
  const { tab = 'all', show = 'waiting', status, about, category, open } = view
  const params = new URLSearchParams()
  if (show === 'settled') params.set('status', status ?? 'SETTLED')
  // A check is waiting or done: nobody marks one as seen.
  if (show === 'reviewed' && tab !== 'checks') params.set('status', 'REVIEWED')
  if (tab === 'reports' && about) params.set('targetType', about)
  if (tab === 'feedback' && category) params.set('category', category)
  const [kind, id] = open?.split(':') ?? []
  if (kind && id) {
    if (tab === 'all') params.set('kind', kind)
    params.set('id', id)
  }
  const query = params.toString()
  return query ? `${INBOX_PATHS[tab]}?${query}` : INBOX_PATHS[tab]
}

/** A link to one item, on the tab of its kind. */
export function itemPath(kind: WaitingKind, id: string): string {
  return inboxPath({ tab: kind, open: `${kind}:${id}` })
}
