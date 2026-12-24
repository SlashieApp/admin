import { ChevronRight } from 'lucide-react'
import Link from 'next/link'

import { RefreshWhenBehind, RetryLoad } from '@/components/DashboardControls'
import {
  AllClear,
  Bones,
  InboxRowBody,
  SeenRowBody,
} from '@/components/InboxRow'
import { INBOX_PATHS, inboxPath } from '@/lib/inboxAddress'
import { INBOX_KINDS } from '@/lib/inboxKinds'
import type { KindCount } from '@/lib/needsYou'
import { WAITING_KINDS } from '@/lib/waiting'
import { loadNeedsYou } from '@/server/home'

/** The rows shown here, on a phone and elsewhere (`.home-needs` in globals.css). */
const ROWS = { phone: 5, wide: 6 }

/** Reports, right to work checks and feedback: the most urgent, and the way to the rest. */
export async function NeedsYou() {
  const { kinds, waiting, seen, problem, counts } = await loadNeedsYou()
  const isCut = kinds.some((kind) => kind.hasMore)
  return (
    <>
      <RefreshWhenBehind counts={counts} />
      <KindLinks kinds={kinds} />
      {problem ? <RetryLoad>{problem}</RetryLoad> : null}
      {waiting.length > 0 ? (
        <>
          <div className="inbox-group">
            <ul>
              {waiting.slice(0, ROWS.wide).map((entry) => (
                <li key={entry.key} className={entry.isDue ? 'is-due' : undefined}>
                  <Link
                    href={inboxPath({ open: entry.key })}
                    prefetch={false}
                    className="inbox-row"
                  >
                    <InboxRowBody entry={entry} />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <Link href={INBOX_PATHS.all} className="home-more">
            <span className="is-phone">
              {moreWords(waiting.length - ROWS.phone, isCut)}
            </span>
            <span className="is-wide">
              {moreWords(waiting.length - ROWS.wide, isCut)}
            </span>
            <ChevronRight size={16} aria-hidden />
          </Link>
        </>
      ) : problem ? null : (
        <AllClear hasSeen={seen.length > 0} />
      )}
      {seen.length > 0 ? (
        <Link
          href={inboxPath({ show: 'reviewed' })}
          prefetch={false}
          className="inbox-seen"
        >
          <SeenRowBody seen={seen} />
        </Link>
      ) : null}
    </>
  )
}

/** The same before the first answer. */
export function NeedsYouWait() {
  return (
    <div aria-busy>
      <KindLinks kinds={null} />
      <p className="visually-hidden">Loading…</p>
      <Bones count={ROWS.wide} />
    </div>
  )
}

/** Beside the name of the card: how many wait, and how many of them are due. */
export async function NeedsYouCount() {
  const { kinds, waiting } = await loadNeedsYou()
  if (waiting.length === 0) return null
  const due = waiting.filter((entry) => entry.isDue).length
  return (
    <>
      <span className="pill">
        {inFigures(waiting.length, kinds.some((kind) => kind.hasMore))}
      </span>
      {due > 0 ? (
        <span className="inbox-due is-due">
          {due.toLocaleString('en-GB')} due today
        </span>
      ) : null}
    </>
  )
}

/** Each kind of work with how many wait, as links to its tab in the Inbox. */
function KindLinks({ kinds }: { kinds: readonly KindCount[] | null }) {
  return (
    <ul className="home-kinds">
      {WAITING_KINDS.map((kind) => {
        const { icon: Icon, many } = INBOX_KINDS[kind]
        const found = kinds?.find((one) => one.kind === kind)
        return (
          <li key={kind}>
            <Link href={INBOX_PATHS[kind]}>
              <Icon size={16} aria-hidden />
              <span>
                {!found ? (
                  <span className="bone" aria-hidden />
                ) : found.count === null ? (
                  <strong>
                    <span aria-hidden>?</span>
                    <span className="visually-hidden">Not loaded:</span>
                  </strong>
                ) : (
                  <strong>{inFigures(found.count, found.hasMore)}</strong>
                )}{' '}
                {many}
              </span>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

/** "1,000+" when there are more than were read. */
function inFigures(count: number, hasMore: boolean): string {
  return `${count.toLocaleString('en-GB')}${hasMore ? '+' : ''}`
}

function moreWords(left: number, isCut: boolean): string {
  if (isCut) return 'More in the inbox'
  return left > 0
    ? `${left.toLocaleString('en-GB')} more in the inbox`
    : 'Open the inbox'
}
