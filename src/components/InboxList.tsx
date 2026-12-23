'use client'

import { Check, ChevronRight, Eye } from 'lucide-react'
import Link from 'next/link'
import type { KeyboardEvent, ReactNode } from 'react'

import { LoadError } from '@/components/LoadError'
import { formatAgo } from '@/lib/dossier'
import {
  DUE_RULE,
  itemReason,
  itemSentAt,
  itemShow,
  itemState,
  itemTitle,
  itemWords,
  type InboxEntry,
  type InboxGroup,
} from '@/lib/inbox'
import { inboxPath, type InboxTab, type InboxView } from '@/lib/inboxAddress'
import { INBOX_KINDS } from '@/lib/inboxKinds'
import type { Inbox, Settled } from '@/lib/useInbox'
import type { WaitingKind } from '@/lib/waiting'

/** What each kind is called in a sentence. */
const IN_WORDS: Record<WaitingKind, string> = {
  reports: 'Reports',
  checks: 'Right to work checks',
  feedback: 'Feedback',
}

const NONE_WAIT: Record<InboxTab, string> = {
  all: 'All clear',
  reports: 'No reports wait for you.',
  checks: 'No checks wait for you.',
  feedback: 'No feedback waits for you.',
}

/** The list of the Inbox, with what is not in it and why. */
export function InboxList({
  view,
  kinds,
  groups,
  seen,
  settledNow,
  inbox,
  settled,
  isReady,
  openKey,
  lastKey,
  onOpen,
  onView,
}: {
  view: InboxView
  /** The kinds that belong in it. */
  kinds: readonly WaitingKind[]
  groups: readonly InboxGroup[]
  /** What someone has seen and not finished. */
  seen: readonly InboxEntry[]
  /** How many were settled in this visit. */
  settledNow: number
  inbox: Inbox
  settled: Settled
  isReady: boolean
  /** The row whose item is beside the list. */
  openKey: string | null
  /** The row that was opened last. */
  lastKey: string | null
  onOpen: (key: string) => void
  onView: (next: Partial<InboxView>) => void
}) {
  const { tab, show } = view
  const isSettled = show === 'settled'
  const failed = isSettled
    ? []
    : kinds.filter((kind) => inbox.kinds[kind].error !== null)
  const isWhole = failed.length === 0
  const isEmpty = groups.length === 0

  // The arrow keys go from row to row, and round at the ends.
  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    const by = { ArrowDown: 1, ArrowUp: -1 }[event.key]
    const row = event.target
    if (!by || !(row instanceof HTMLElement) || !row.matches('.inbox-row')) return
    const rows = Array.from(
      event.currentTarget.querySelectorAll<HTMLElement>('.inbox-row'),
    )
    event.preventDefault()
    rows.at((rows.indexOf(row) + by) % rows.length)?.focus()
  }

  if (!isReady) {
    return (
      <div className="inbox-rows">
        <Bones count={7} />
      </div>
    )
  }

  return (
    <div className="inbox-rows" onKeyDown={onKeyDown}>
      {failed.length === kinds.length ? (
        <LoadError
          busy={failed.some((kind) => inbox.kinds[kind].busy)}
          onRetry={() => failed.forEach((kind) => inbox.kinds[kind].retry())}
        >
          {tab === 'all' ? 'The inbox' : IN_WORDS[tab]} could not be loaded, so
          this page does not show what is waiting.{' '}
          {inbox.kinds[failed[0]].error}
        </LoadError>
      ) : (
        failed.map((kind) => (
          <LoadError
            key={kind}
            busy={inbox.kinds[kind].busy}
            onRetry={inbox.kinds[kind].retry}
          >
            {IN_WORDS[kind]} could not be loaded, so this list is not complete.{' '}
            {inbox.kinds[kind].error}
          </LoadError>
        ))
      )}
      {isSettled
        ? null
        : kinds.map((kind) =>
            inbox.kinds[kind].isCut ? (
              <p key={kind} className="inbox-partial">
                {IN_WORDS[kind]}: there are more than this list can hold, so
                some are missing.
              </p>
            ) : null,
          )}

      {groups.map(({ name, entries, count }) => (
        <section key={name} className="inbox-group">
          <h2>
            {name}
            {count === null ? null : <span>{count.toLocaleString('en-GB')}</span>}
          </h2>
          <ul>
            {entries.map((entry) => (
              <Row
                key={entry.key}
                entry={entry}
                href={inboxPath({ ...view, open: entry.key })}
                isOpen={entry.key === openKey}
                wasOpened={entry.key === lastKey}
                onOpen={() => onOpen(entry.key)}
              />
            ))}
          </ul>
        </section>
      ))}
      {isEmpty && isWhole && !(isSettled && settled.error) ? (
        <Empty view={view} hasSeen={seen.length > 0} />
      ) : null}
      {isSettled && settled.error ? (
        <LoadError busy={settled.isMore} onRetry={settled.retry}>
          What was settled {isEmpty ? '' : 'before that '}could not be loaded.{' '}
          {settled.error}
        </LoadError>
      ) : null}

      {show === 'waiting' && seen.length > 0 ? (
        <button
          type="button"
          className="inbox-seen"
          onClick={() => onView({ show: 'reviewed', status: null })}
        >
          <Eye size={16} aria-hidden />
          {seen.length.toLocaleString('en-GB')} seen, not finished yet
          {seen.some((entry) => entry.isDue) ? (
            <span className="inbox-due is-due">Due today</span>
          ) : null}
          <ChevronRight size={16} aria-hidden />
        </button>
      ) : null}
      <Foot>
        {isSettled ? (
          settledFoot(kinds, settled)
        ) : failed.length === kinds.length ? null : show === 'reviewed' ? (
          <p>Seen, not finished yet. They stay here until you settle them.</p>
        ) : settledNow > 0 ? (
          <button
            type="button"
            className="link-button"
            onClick={() => onView({ show: 'settled', status: null })}
          >
            {settledNow.toLocaleString('en-GB')} settled just now. Show
          </button>
        ) : isEmpty ? null : (
          <p>{DUE_RULE}</p>
        )}
      </Foot>
    </div>
  )
}

function settledFoot(kinds: readonly WaitingKind[], settled: Settled): ReactNode {
  const hasMore = settled.goesOn && !settled.error
  // The API has no list of the checks that are done.
  const hasChecks = kinds.includes('checks')
  if (!hasMore && !hasChecks) return null
  return (
    <>
      {hasMore ? (
        <button
          type="button"
          className="link-button"
          aria-disabled={settled.isMore || undefined}
          onClick={settled.more}
        >
          {settled.isMore ? 'Loading more…' : 'Load more'}
        </button>
      ) : null}
      {hasChecks ? (
        <p>
          The result of an earlier right to work check is on the worker’s own
          page.
        </p>
      ) : null}
    </>
  )
}

/** Under the list. What can be pressed in it stays in view. */
function Foot({ children }: { children: ReactNode }) {
  return children ? <div className="inbox-list-foot">{children}</div> : null
}

function Empty({ view, hasSeen }: { view: InboxView; hasSeen: boolean }) {
  const { tab, show, about, category } = view
  const isAll = show === 'waiting' && tab === 'all'
  const words =
    show !== 'waiting' || about || category
      ? 'Nothing here.'
      : isAll && hasSeen
        ? 'Nothing new waits for you.'
        : NONE_WAIT[tab]
  return (
    <div className="list-empty">
      <Check size={24} aria-hidden />
      <p>{words}</p>
      {isAll && !hasSeen ? (
        <p className="meta">Reports, checks and feedback were all counted.</p>
      ) : null}
    </div>
  )
}

function Row({
  entry: { key, item, dueWords, isDue },
  href,
  isOpen,
  wasOpened,
  onOpen,
}: {
  entry: InboxEntry
  href: string
  isOpen: boolean
  wasOpened: boolean
  onOpen: () => void
}) {
  const kind = INBOX_KINDS[item.kind]
  const words = itemWords(item)
  const isSettled = itemShow(item) === 'settled'
  return (
    <li className={isDue ? 'is-due' : undefined}>
      <Link
        href={href}
        prefetch={false}
        className="inbox-row"
        aria-current={isOpen ? 'true' : undefined}
        data-opened={wasOpened || undefined}
        data-key={key}
        onClick={(event) => {
          // For another tab or window.
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
            return
          }
          event.preventDefault()
          onOpen()
        }}
      >
        <span className="inbox-kind">
          <kind.icon size={16} aria-hidden />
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
          {words ? <span className="inbox-words">{words}</span> : null}
        </span>
      </Link>
    </li>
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
