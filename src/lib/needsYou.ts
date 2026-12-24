import { itemShow, toEntry, waitingGroups, type InboxEntry } from '@/lib/inbox'
import { INBOX_KINDS } from '@/lib/inboxKinds'
import type { Pile } from '@/lib/inboxPile'
import type { WaitingCounts, WaitingKind } from '@/lib/waiting'

/** One kind of work as it was read, or why it could not be. */
export type ReadKind = { kind: WaitingKind } & (
  | { data: Pile; error: null }
  | { data: null; error: string }
)

/** How many wait. It is not known when they could not be loaded. */
export type KindCount = {
  kind: WaitingKind
  count: number | null
  /** There are more than were read. */
  hasMore: boolean
}

/** What Home says of the work that waits for a person. */
export type NeedsYou = {
  kinds: KindCount[]
  /** What nobody has looked at yet, in the order to do it. */
  waiting: InboxEntry[]
  /** What someone has seen and not finished. */
  seen: InboxEntry[]
  /** Why some of it is not here. */
  problem: string | null
  /** The counts that are whole, to compare with those in the menu. */
  counts: Partial<WaitingCounts>
}

export function needsYou(read: readonly ReadKind[], today: string): NeedsYou {
  const entries = read
    .flatMap(({ data }) => data?.items ?? [])
    .map((item) => toEntry(item, today))
  const waiting = waitingGroups(
    entries.filter(({ item }) => itemShow(item) === 'waiting'),
  )
    .flatMap((group) => group.entries)
    // The Inbox has these under a heading that says so. Here the row does.
    .map((entry) =>
      entry.due === null ? { ...entry, dueWords: 'Date not known' } : entry,
    )
  const kinds = read.map(({ kind, data }) => ({
    kind,
    count: data && waiting.filter(({ item }) => item.kind === kind).length,
    hasMore: data?.isCut ?? false,
  }))

  return {
    kinds,
    waiting,
    seen: entries.filter(({ item }) => itemShow(item) === 'reviewed'),
    problem: problemWords(read),
    counts: Object.fromEntries(
      kinds
        .filter(({ count, hasMore }) => count !== null && !hasMore)
        .map(({ kind, count }) => [kind, count]),
    ),
  }
}

function problemWords(read: readonly ReadKind[]): string | null {
  const failed = read.filter(({ error }) => error !== null)
  if (failed.length === 0) return null
  const why = failed[0].error
  if (failed.length === read.length) {
    return `The inbox could not be loaded, so this page does not show what is waiting. ${why}`
  }
  const names = failed.map(({ kind }, index) => {
    const name = INBOX_KINDS[kind].inFull
    return index === 0 ? name : name.toLowerCase()
  })
  return `${names.join(' and ')} could not be loaded, so this list is not complete. ${why}`
}
