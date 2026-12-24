'use client'

import { useEffect, useMemo, useRef, useState } from 'react'

import { useAgentChanges } from '@/lib/ai/agent'
import { graphqlErrorMessage } from '@/lib/graphqlErrors'
import {
  itemKey,
  itemShow,
  mergeSettled,
  type InboxItem,
  type SettledList,
} from '@/lib/inbox'
import { inboxPath, type InboxView } from '@/lib/inboxAddress'
import { loadPile, readSettled, settledSources } from '@/lib/inboxData'
import type { Pile } from '@/lib/inboxPile'
import { listMemory } from '@/lib/listMemory'
import type { WaitingCounts, WaitingKind } from '@/lib/waiting'
import { useWaiting } from '@/lib/waitingCounts'

/** One kind of work, as far as it is known. */
type KindOfWork = {
  /** Everything that is not settled. Null until it is known, and once it fails. */
  items: InboxItem[] | null
  /** There are more than were read. */
  isCut: boolean
  /** Stays while it is asked again. */
  error: string | null
}

export type Inbox = ReturnType<typeof useInbox>
export type Settled = ReturnType<typeof useSettled>

/**
 * What waits, one kind at a time, so one that cannot be loaded leaves the others
 * as they are. It is read again when the menu counts something else than is
 * here, and when Ask AI changed something.
 */
function useKind(kind: WaitingKind, counts: WaitingCounts | null) {
  const memory = `inbox/${kind}`
  const agentChanges = useAgentChanges()
  const [asks, setAsks] = useState(0)
  const [answer, setAnswer] = useState<KindOfWork & { to: string | null }>(
    () => {
      const kept = listMemory.pageAt<Pile>(memory)
      return {
        items: kept?.items ?? null,
        isCut: kept?.isCut ?? false,
        error: null,
        to: null,
      }
    },
  )
  const ask = `${asks}/${agentChanges}`
  const busy = answer.to !== ask
  /** How often something was saved here. */
  const saves = useRef(0)

  useEffect(() => {
    let isOver = false
    const savesBefore = saves.current
    loadPile(kind).then(
      (pile) => {
        if (isOver) return
        // What was saved meanwhile may not be in this answer yet.
        if (saves.current !== savesBefore) setAsks((count) => count + 1)
        else setAnswer({ ...pile, error: null, to: ask })
      },
      (err: unknown) => {
        if (isOver) return
        const error = graphqlErrorMessage(err)
        setAnswer({ items: null, isCut: false, error, to: ask })
      },
    )
    return () => {
      isOver = true
    }
  }, [kind, ask])

  useEffect(() => {
    const { items, isCut } = answer
    if (items) listMemory.keepPage(memory, { items, isCut } satisfies Pile)
  }, [memory, answer])

  // The menu counts again on each page, and when the browser tab is seen again.
  const [seen, setSeen] = useState(counts)
  if (counts !== seen) {
    setSeen(counts)
    const here = answer.items?.filter((item) => itemShow(item) === 'waiting')
    const isBehind = here && counts && counts[kind] !== here.length
    if (isBehind && !busy && !answer.isCut) setAsks(asks + 1)
  }

  /** It was saved: a settled one leaves, and any other one stays or comes back. */
  function put(item: InboxItem) {
    saves.current += 1
    const key = itemKey(item)
    setAnswer((current) => {
      if (!current.items) return current
      const others = current.items.filter((other) => itemKey(other) !== key)
      const stays = itemShow(item) !== 'settled'
      return { ...current, items: stays ? [item, ...others] : others }
    })
  }

  return { ...answer, busy, put, retry: () => setAsks(asks + 1) }
}

const SETTLED_NOW = 'inbox/settled'

/** The three kinds of work, and what was settled in this visit. */
export function useInbox() {
  const { counts, refresh } = useWaiting()
  const kinds = {
    reports: useKind('reports', counts),
    checks: useKind('checks', counts),
    feedback: useKind('feedback', counts),
  }
  const { items: reports } = kinds.reports
  const { items: checks } = kinds.checks
  const { items: feedback } = kinds.feedback

  const work = useMemo(
    () => [...(reports ?? []), ...(checks ?? []), ...(feedback ?? [])],
    [reports, checks, feedback],
  )

  const [settled, setSettled] = useState<InboxItem[]>(
    () => listMemory.pageAt<InboxItem[]>(SETTLED_NOW) ?? [],
  )
  useEffect(() => listMemory.keepPage(SETTLED_NOW, settled), [settled])

  // A worker whose check was done can send a new one. Then that is what counts.
  const settledNow = useMemo(() => {
    const waits = new Set(work.map(itemKey))
    return settled.filter((item) => !waits.has(itemKey(item)))
  }, [settled, work])

  /** Something was saved. */
  function put(item: InboxItem) {
    const key = itemKey(item)
    setSettled((current) => {
      const others = current.filter((other) => itemKey(other) !== key)
      return itemShow(item) === 'settled' ? [item, ...others] : others
    })
    kinds[item.kind].put(item)
    // One fewer waits, or one more, so the menu counts again.
    refresh()
  }

  return { kinds, work, settledNow, counts, put }
}

type SettledPages = {
  /** The list they are of. */
  of: string
  lists: SettledList[]
  error: string | null
}

/** What was settled before, a page at a time, while the Inbox shows Settled. */
export function useSettled(view: InboxView) {
  const agentChanges = useAgentChanges()
  const [attempt, setAttempt] = useState(0)
  const [pages, setPages] = useState<SettledPages | null>(null)
  const [isMore, setIsMore] = useState(false)

  const { tab, show, status, about, category } = view
  const isOn = show === 'settled'
  const list = inboxPath({ ...view, open: null })
  const sources = useMemo(
    () => (isOn ? settledSources({ tab, status, about, category }) : []),
    [isOn, tab, status, about, category],
  )

  useEffect(() => {
    if (sources.length === 0) return
    let isOver = false
    Promise.all(sources.map((source) => readSettled(source))).then(
      (lists) => {
        if (!isOver) setPages({ of: list, lists, error: null })
      },
      (err: unknown) => {
        if (isOver) return
        setPages({ of: list, lists: [], error: graphqlErrorMessage(err) })
      },
    )
    return () => {
      isOver = true
    }
  }, [sources, list, attempt, agentChanges])

  const current = pages?.of === list ? pages : null
  const items = useMemo(
    () => (current ? mergeSettled(current.lists) : null),
    [current],
  )

  /** The next page of each list that goes on. */
  async function more() {
    if (!current || isMore) return
    setIsMore(true)
    try {
      const lists = await Promise.all(
        current.lists.map(async (one, index) => {
          const source = sources[index]
          if (!source || !one.nextCursor) return one
          const next = await readSettled(source, one.nextCursor)
          return { ...next, items: [...one.items, ...next.items] }
        }),
      )
      setPages((now) =>
        now === current ? { ...current, lists, error: null } : now,
      )
    } catch (err) {
      const error = graphqlErrorMessage(err)
      setPages((now) => (now === current ? { ...current, error } : now))
    } finally {
      setIsMore(false)
    }
  }

  return {
    /** Null while they are not known yet. */
    items: sources.length === 0 ? [] : items,
    goesOn: current?.lists.some((one) => one.nextCursor) ?? false,
    error: isOn ? (current?.error ?? null) : null,
    more: () => void more(),
    isMore,
    /** The first page again, or the next one when that is what failed. */
    retry: () => {
      if (current && current.lists.length > 0) return void more()
      setPages(null)
      setAttempt((count) => count + 1)
    },
  }
}
