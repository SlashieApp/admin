import { Check, ChevronRight, Eye } from 'lucide-react'
import type { ReactNode } from 'react'

import { formatAgo } from '@/lib/dossier'
import {
  itemReason,
  itemSentAt,
  itemShow,
  itemState,
  itemTitle,
  type InboxEntry,
} from '@/lib/inbox'
import { INBOX_KINDS } from '@/lib/inboxKinds'

/** What a row says about its item, in the Inbox and on Home. */
export function InboxRowBody({
  entry: { item, dueWords, isDue },
  children,
}: {
  entry: InboxEntry
  /** A line under it. */
  children?: ReactNode
}) {
  const { icon: Icon } = INBOX_KINDS[item.kind]
  const isSettled = itemShow(item) === 'settled'
  return (
    <>
      <span className="inbox-kind">
        <Icon size={16} aria-hidden />
      </span>
      <span className="inbox-text">
        <span className="inbox-line">
          <span className="inbox-title">{itemTitle(item)}</span>
          <span className={isDue ? 'inbox-due is-due' : 'inbox-due'}>
            {isSettled ? itemState(item) : dueWords}
          </span>
        </span>
        <span className="inbox-line">
          <span className="inbox-reason">{itemReason(item)}</span>
          {isSettled ? null : (
            <span className="inbox-ago">{formatAgo(itemSentAt(item))}</span>
          )}
        </span>
        {children}
      </span>
    </>
  )
}

/** What someone has seen and not finished: how much, and that some is due. */
export function SeenRowBody({ seen }: { seen: readonly InboxEntry[] }) {
  return (
    <>
      <Eye size={16} aria-hidden />
      {seen.length.toLocaleString('en-GB')} seen, not finished yet
      {seen.some((entry) => entry.isDue) ? (
        <span className="inbox-due is-due">Due today</span>
      ) : null}
      <ChevronRight size={16} aria-hidden />
    </>
  )
}

/** All of it was read, and nothing new waits. */
export function AllClear({ hasSeen }: { hasSeen: boolean }) {
  return (
    <div className="list-empty">
      <Check size={24} aria-hidden />
      <p>{hasSeen ? 'Nothing new waits for you.' : 'All clear'}</p>
      {hasSeen ? null : (
        <p className="meta">Reports, checks and feedback were all counted.</p>
      )}
    </div>
  )
}

/** Grey lines where the words will be. */
export function Bones({ count }: { count: number }) {
  return (
    <div className="inbox-bones" aria-hidden>
      {Array.from({ length: count }, (_, index) => (
        <span key={index} />
      ))}
    </div>
  )
}
