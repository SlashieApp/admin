'use client'

import { Check } from 'lucide-react'
import Link from 'next/link'
import type { KeyboardEvent, ReactNode } from 'react'

import {
  AllClear,
  Bones,
  InboxRowBody,
  SeenRowBody,
} from '@/components/InboxRow'
import { LoadError } from '@/components/LoadError'
import {
  DUE_RULE,
  itemWords,
  type InboxEntry,
  type InboxGroup,
} from '@/lib/inbox'
import { inboxPath, type InboxView } from '@/lib/inboxAddress'
import { INBOX_KINDS } from '@/lib/inboxKinds'
import type { Inbox, Settled } from '@/lib/useInbox'
import type { WaitingKind } from '@/lib/waiting'

const NONE_WAIT: Record<WaitingKind, string> = {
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
          {tab === 'all' ? 'The inbox' : INBOX_KINDS[tab].inFull} could not be
          loaded, so this page does not show what is waiting.{' '}
          {inbox.kinds[failed[0]].error}
        </LoadError>
      ) : (
        failed.map((kind) => (
          <LoadError
            key={kind}
            busy={inbox.kinds[kind].busy}
            onRetry={inbox.kinds[kind].retry}
          >
            {INBOX_KINDS[kind].inFull} could not be loaded, so this list is not
            complete. {inbox.kinds[kind].error}
          </LoadError>
        ))
      )}
      {isSettled
        ? null
        : kinds.map((kind) =>
            inbox.kinds[kind].isCut ? (
              <p key={kind} className="inbox-partial">
                {INBOX_KINDS[kind].inFull}: there are more than this list can
                hold, so some are missing.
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
          <SeenRowBody seen={seen} />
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
  if (show === 'waiting' && tab === 'all') return <AllClear hasSeen={hasSeen} />
  const isWhole = show === 'waiting' && tab !== 'all' && !about && !category
  return (
    <div className="list-empty">
      <Check size={24} aria-hidden />
      <p>{isWhole ? NONE_WAIT[tab] : 'Nothing here.'}</p>
    </div>
  )
}

function Row({
  entry,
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
  const words = itemWords(entry.item)
  return (
    <li className={entry.isDue ? 'is-due' : undefined}>
      <Link
        href={href}
        prefetch={false}
        className="inbox-row"
        aria-current={isOpen ? 'true' : undefined}
        data-opened={wasOpened || undefined}
        data-key={entry.key}
        onClick={(event) => {
          // For another tab or window.
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
            return
          }
          event.preventDefault()
          onOpen()
        }}
      >
        <InboxRowBody entry={entry}>
          {words ? <span className="inbox-words">{words}</span> : null}
        </InboxRowBody>
      </Link>
    </li>
  )
}
