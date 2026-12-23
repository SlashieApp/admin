import Link from 'next/link'

import type { AdminWaitingQuery } from '@codegen/schema'
import { RefreshWhenBehind } from '@/components/DashboardControls'
import { INBOX_PATHS } from '@/lib/inboxAddress'
import {
  toWaitingCounts,
  toWaitingItems,
  waitingPhrase,
  waitingTotal,
  waitingWords,
  type WaitingItem,
  type WaitingKind,
} from '@/lib/waiting'

/** The order of the menu, reports first: they are about people's safety. */
const KINDS: readonly WaitingKind[] = ['reports', 'checks', 'feedback']

/** Reports, right to work checks and feedback a person has to look at. */
export function NeedsYou({ waiting }: { waiting: AdminWaitingQuery }) {
  const counts = toWaitingCounts(waiting)
  const items = toWaitingItems(waiting)
  return (
    <>
      <RefreshWhenBehind counts={counts} />
      {waitingTotal(counts) === 0 ? (
        <p className="section waiting-none">
          Nothing is waiting: no open reports, no checks and no open feedback.
        </p>
      ) : (
        <div className="waiting-grid">
          {KINDS.map((kind) => (
            <WaitingCard
              key={kind}
              kind={kind}
              count={counts[kind]}
              items={items[kind]}
            />
          ))}
        </div>
      )}
    </>
  )
}

function WaitingCard({
  kind,
  count,
  items,
}: {
  kind: WaitingKind
  count: number
  items: WaitingItem[]
}) {
  if (count === 0) {
    return (
      <article className="section waiting-card">
        <h3 className="waiting-title muted">{waitingPhrase(kind, 0)}</h3>
      </article>
    )
  }
  return (
    <article className="section waiting-card">
      <h3 className="waiting-title">
        <Link href={INBOX_PATHS[kind]}>
          <span className="waiting-number">{count}</span>{' '}
          {waitingWords(kind, count)}
        </Link>
      </h3>
      <ul className="waiting-list">
        {items.map((item) => (
          <li key={item.id}>
            <Link href={item.href} className="waiting-item">
              <span className="waiting-item-title">{item.title}</span>
              <span className="meta">{item.detail}</span>
            </Link>
          </li>
        ))}
      </ul>
      {count > items.length ? (
        <Link href={INBOX_PATHS[kind]} className="inline-link">
          See all {count}
        </Link>
      ) : null}
    </article>
  )
}
