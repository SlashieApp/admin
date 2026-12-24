'use client'

import {
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  Inbox as InboxIcon,
} from 'lucide-react'
import { usePathname, useSearchParams } from 'next/navigation'
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from 'react'

import { CheckDetail } from '@/components/ChecksInbox'
import { FeedbackDetail } from '@/components/FeedbackInbox'
import { Header } from '@/components/Header'
import { InboxPlace } from '@/components/InboxItem'
import { Bones, InboxList } from '@/components/InboxList'
import { InboxShowButton, InboxTabs } from '@/components/InboxTabs'
import { LoadError } from '@/components/LoadError'
import { ReportDetail } from '@/components/ReportsInbox'
import type { TabCount } from '@/components/Segmented'
import { NoticeBar, UndoNotice } from '@/components/UndoNotice'
import { countWords } from '@/lib/dossier'
import { showFilters } from '@/lib/filterForm'
import {
  isInView,
  itemKey,
  itemShow,
  itemTitle,
  neighbour,
  reviewedGroups,
  settledGroups,
  stepFrom,
  toEntry,
  viewWith,
  waitingGroups,
  waitingSummary,
  type InboxItem,
} from '@/lib/inbox'
import {
  inboxPath,
  parseInboxView,
  type InboxShow,
  type InboxTab,
  type InboxView,
} from '@/lib/inboxAddress'
import { loadItem } from '@/lib/inboxData'
import { INBOX_KINDS } from '@/lib/inboxKinds'
import { readLetterKeys, saveLetterKeys } from '@/lib/letterKeys'
import { stepBefore } from '@/lib/listMemory'
import { reportHeading } from '@/lib/reports'
import { useInbox, useSettled } from '@/lib/useInbox'
import { useMediaQuery } from '@/lib/useMediaQuery'
import { useOpenRow } from '@/lib/useOpenRow'
import { useStatusChange, type StatusMove } from '@/lib/useStatusChange'
import type { WaitingKind } from '@/lib/waiting'
import { londonToday } from '@/lib/workingDays'

const KINDS: readonly WaitingKind[] = ['reports', 'checks', 'feedback']

/** After one is settled the next one opens. A press this soon was not for that one. */
const STRAY_MS = 500

/**
 * Where the focus goes once another item is drawn: to the item, to its row, or
 * to the item only when the focus was lost with the item before. `next`: it
 * opened by itself, as the one before was settled.
 */
type FocusOn = 'item' | 'row' | 'lost' | 'next'

/** The styles know if the list and what is open fit side by side (`--panes`). */
function usePanes(page: RefObject<HTMLElement | null>): number {
  const [panes, setPanes] = useState(1)
  useLayoutEffect(() => {
    const box = page.current
    if (!box) return
    const read = () =>
      setPanes(Number(getComputedStyle(box).getPropertyValue('--panes')) || 1)
    read()
    const watch = new ResizeObserver(read)
    watch.observe(box)
    return () => watch.disconnect()
  }, [page])
  return panes
}

/**
 * Reports, right to work checks and feedback in one list, and what is open
 * beside it. Where there is no room for both, one of the two has the page.
 */
export function Inbox() {
  const pathname = usePathname()
  const params = useSearchParams()
  const view = useMemo(() => parseInboxView(pathname, params), [pathname, params])
  const { tab, show } = view
  const page = useRef<HTMLDivElement>(null)
  const panes = usePanes(page)
  const inbox = useInbox()
  const settled = useSettled(view)
  const { work, settledNow } = inbox

  // ---- The list ----
  const kinds = tab === 'all' ? KINDS : [tab]
  const isKnown = (kind: WaitingKind) => {
    const { items, error } = inbox.kinds[kind]
    return items !== null || error !== null
  }
  const isReady =
    show === 'settled' ? settled.items !== null : kinds.every(isKnown)

  const today = londonToday()
  const entriesOf = (items: readonly InboxItem[], shown: InboxView) =>
    items.filter((item) => isInView(item, shown)).map((item) => toEntry(item, today))
  const seen = entriesOf(work, { ...view, show: 'reviewed', status: null })
  const here = new Set([...work, ...settledNow].map(itemKey))
  const groups =
    show === 'waiting'
      ? waitingGroups(entriesOf(work, view))
      : show === 'reviewed'
        ? reviewedGroups(seen)
        : settledGroups(
            entriesOf(settledNow, view),
            entriesOf(
              (settled.items ?? []).filter((item) => !here.has(itemKey(item))),
              view,
            ),
            settled.goesOn,
          )
  const keys = groups.flatMap(({ entries }) => entries.map(({ key }) => key))

  function countIn(one: InboxTab, shown: InboxShow): number {
    return work.filter(
      (item) =>
        itemShow(item) === shown && (one === 'all' || item.kind === one),
    ).length
  }

  function tabCount(one: InboxTab): TabCount {
    if (show === 'settled') return null
    const its = one === 'all' ? KINDS : [one]
    if (its.every((kind) => inbox.kinds[kind].error !== null)) return 'failed'
    return its.every(isKnown) ? countIn(one, show) : null
  }

  // ---- What is open ----
  const list = inboxPath({ ...view, open: null })
  // Beside the list there is always something open. It starts with the first,
  // and that stays when something newer comes in above it.
  const [first, setFirst] = useState({ list, key: '' })
  const firstKey =
    first.list === list && keys.includes(first.key) ? first.key : keys[0]
  if (isReady && firstKey && (first.list !== list || first.key !== firstKey)) {
    setFirst({ list, key: firstKey })
  }
  const openKey =
    view.open ?? (panes === 2 && isReady ? (firstKey ?? null) : null)
  const isOne = panes === 1 && openKey !== null

  const found = openKey
    ? [...work, ...settledNow, ...(settled.items ?? [])].find(
        (item) => itemKey(item) === openKey,
      )
    : undefined
  const asked = useOpenRow<InboxItem>({
    id: found ? null : openKey,
    load: loadItem,
  })
  const answer = found ?? asked.row
  // It stays while it is read again, with what was typed for it.
  const [drawn, setDrawn] = useState<InboxItem | null>(null)
  if (answer && answer !== drawn) setDrawn(answer)
  const item =
    answer ?? (drawn && itemKey(drawn) === openKey ? drawn : null)

  const [lastKey, setLastKey] = useState<string | null>(null)
  if (openKey && openKey !== lastKey) setLastKey(openKey)

  const at = openKey ? keys.indexOf(openKey) : -1
  const goesOn = show === 'settled' && settled.goesOn
  const position =
    at === -1 ? null : `${at + 1} of ${keys.length}${goesOn ? '+' : ''}`

  // ---- Going from one to another ----
  /** For what happens later, such as when something is saved. */
  const latest = useRef({ view, keys, openKey, panes })
  useLayoutEffect(() => {
    latest.current = { view, keys, openKey, panes }
  })
  const focusOn = useRef<FocusOn | null>(null)
  const openedAt = useRef(-STRAY_MS)
  const itemBox = useRef<HTMLElement>(null)
  const rowOf = (mark: string) =>
    page.current?.querySelector<HTMLElement>(`.inbox-row[${mark}]`)

  /** In one pane the list is a step back from what is open. */
  function open(key: string, focus: FocusOn) {
    if (key !== view.open) {
      showFilters(
        inboxPath({ ...view, open: key }),
        panes === 2 || view.open !== null,
      )
    }
    if (key === openKey) itemBox.current?.focus({ preventScroll: true })
    else focusOn.current = focus
  }

  function step(by: 1 | -1) {
    const key = stepFrom(keys, openKey, by)
    if (!key) return
    const inList = document.activeElement?.matches('.inbox-row')
    open(key, inList && panes === 2 ? 'row' : 'lost')
  }

  function close() {
    const path = inboxPath({ ...latest.current.view, open: null })
    const isStepBack =
      stepBefore() === new URL(path, window.location.href).href
    if (isStepBack) window.history.back()
    else showFilters(path, true)
  }

  useLayoutEffect(() => {
    const focus = focusOn.current
    focusOn.current = null
    if (focus === 'next') openedAt.current = performance.now()
    const isLost = document.activeElement === document.body
    if (focus === 'row') rowOf('aria-current')?.focus({ preventScroll: true })
    else if (focus && (focus !== 'lost' || isLost)) {
      itemBox.current?.focus({ preventScroll: true })
    }
  }, [openKey])

  useLayoutEffect(() => {
    if (panes === 2) rowOf('aria-current')?.scrollIntoView({ block: 'nearest' })
  }, [panes, openKey, isReady])

  // One pane: an item starts at its top, and the list is where it was left.
  const wasOne = useRef(false)
  useLayoutEffect(() => {
    const isBack = wasOne.current && !isOne && panes === 1
    wasOne.current = isOne
    if (isOne) window.scrollTo({ top: 0, behavior: 'instant' })
    if (!isBack) return
    const row = rowOf('data-opened')
    row?.scrollIntoView({ block: 'center', behavior: 'instant' })
    row?.focus({ preventScroll: true })
  }, [isOne, openKey, panes])

  // ---- Saving ----
  function onSaved(saved: InboxItem, move: StatusMove) {
    inbox.put(saved)
    const now = latest.current
    const key = itemKey(saved)
    if (move === 'change') {
      // It stays in the list, or something else was opened meanwhile.
      if (key !== now.openKey || isInView(saved, now.view)) return
      const next = neighbour(now.keys, key)
      if (!next) return close()
      focusOn.current = 'next'
      showFilters(inboxPath({ ...now.view, open: next }), true)
      return
    }
    const next = viewWith(saved, now.view)
    // In one pane it is back in its list. Undo opens what was open.
    const inList =
      now.panes === 1 && (move === 'back' || now.view.open === null)
    focusOn.current = 'item'
    setLastKey(key)
    showFilters(inboxPath(inList ? { ...next, open: null } : next), true)
  }

  const { setStatus, saving, notice, say, closeNotice } = useStatusChange(onSaved)

  // ---- The bar at the foot of the item ----
  const [bar, setBar] = useState<HTMLElement | null>(null)
  const [letterKeys, setLetterKeys] = useState(readLetterKeys)
  const hasMouse = useMediaQuery('(any-hover: hover)')
  const place = useMemo(
    () => ({
      bar,
      hasLetterKeys: letterKeys,
      isStray: (event: { detail: number }) =>
        event.detail > 1 || performance.now() - openedAt.current < STRAY_MS,
      say: (text: string, tone: 'ok' | 'error' = 'ok') => say({ tone, text }),
    }),
    [bar, letterKeys, say],
  )
  const hasBar = item !== null && (isOne || panes === 2)

  const closeNote = useCallback(() => {
    // Its button goes away with it.
    const hadFocus = document.activeElement?.closest('.inbox-note')
    closeNotice()
    if (hadFocus) itemBox.current?.focus({ preventScroll: true })
  }, [closeNotice])

  // ---- Letter keys ----
  const onKey = useEffectEvent((event: KeyboardEvent) => {
    const { target, key } = event
    const box = page.current
    if (!letterKeys || !box || !(target instanceof Element)) return
    if (event.ctrlKey || event.metaKey || event.altKey) return
    // Only here: not in the menu or in Ask AI, and not where someone types.
    if (!box.contains(target) && !target.contains(box)) return
    if (target.closest('input, textarea, select')) return
    if (box.closest('[inert]') || document.querySelector('dialog[open]')) return
    const letter = key.toUpperCase()
    if (letter === 'J') step(1)
    else if (letter === 'K') step(-1)
    else if (event.repeat) return
    else if (letter === 'Z') notice?.undo?.()
    else if (letter === 'R' || letter === 'D') {
      bar
        ?.querySelector<HTMLElement>(`[aria-keyshortcuts="${letter}"]`)
        ?.click()
    }
  })
  useEffect(() => {
    const listen = (event: KeyboardEvent) => onKey(event)
    document.addEventListener('keydown', listen)
    return () => document.removeEventListener('keydown', listen)
  }, [])

  function onView(next: Partial<InboxView>) {
    showFilters(inboxPath({ ...view, ...next, open: null }))
  }

  const showButton = (onPhone: boolean) => (
    <InboxShowButton
      view={view}
      countOf={(shown) =>
        shown !== 'settled' && kinds.every((kind) => inbox.kinds[kind].items)
          ? countIn(tab, shown)
          : undefined
      }
      onView={onView}
      letterKeys={hasMouse ? letterKeys : null}
      onLetterKeys={(on) => {
        saveLetterKeys(on)
        setLetterKeys(on)
      }}
      onPhone={onPhone}
    />
  )
  const steps = (className: string) => (
    <StepButtons
      hasBefore={stepFrom(keys, openKey, -1) !== null}
      hasNext={stepFrom(keys, openKey, 1) !== null}
      onStep={step}
      className={className}
    />
  )
  const summary = waitingSummary(entriesOf(work, parseInboxView('', params)))

  return (
    <div ref={page} className="inbox-page" data-open={isOne || undefined}>
      {isOne ? (
        <Header
          title={position ?? (item ? INBOX_KINDS[item.kind].name : 'Inbox')}
          back={{ href: list, label: 'Inbox', onBack: close }}
          actions={steps('not-on-phone')}
        />
      ) : (
        <>
          <Header
            title="Inbox"
            actions={
              <>
                {show === 'waiting' && summary ? (
                  <p className="inbox-sum not-on-phone">{summary}</p>
                ) : null}
                {showButton(true)}
              </>
            }
          />
          <div className="inbox-choose">
            <InboxTabs
              tab={tab}
              countOf={tabCount}
              onTab={(next) => showFilters(inboxPath({ tab: next, show }))}
            />
            {showButton(false)}
          </div>
        </>
      )}
      <p className="visually-hidden" role="status">
        {isOne
          ? item && [position, itemTitle(item)].filter(Boolean).join(': ')
          : isReady
            ? countWords(keys.length, 'item')
            : 'Loading the inbox…'}
      </p>

      <div className="inbox">
        <div className="inbox-list">
          <InboxList
            view={view}
            kinds={kinds}
            groups={groups}
            seen={seen}
            settledNow={
              settledNow.filter((one) =>
                isInView(one, { ...view, show: 'settled', status: null }),
              ).length
            }
            inbox={inbox}
            settled={settled}
            isReady={isReady}
            openKey={panes === 2 ? openKey : null}
            lastKey={lastKey}
            onOpen={(key) => open(key, 'item')}
            onView={onView}
          />
          {letterKeys ? (
            <p className="inbox-keys">
              <kbd>J</kbd> next <kbd>K</kbd> the one before <kbd>Z</kbd> undo
            </p>
          ) : null}
        </div>

        <div className="inbox-pane">
          <InboxPlace value={place}>
            <section
              // Another item starts afresh, at its top.
              key={openKey}
              ref={itemBox}
              className="inbox-item"
              tabIndex={-1}
              aria-label={item ? nameOf(item) : undefined}
            >
              {item ? (
                <div className="inbox-item-in">
                  {item.kind === 'reports' ? (
                    <ReportDetail
                      item={item}
                      saving={saving}
                      onStatus={(status) =>
                        setStatus(item, {
                          kind: 'reports',
                          id: item.row.id,
                          status,
                        })
                      }
                    />
                  ) : item.kind === 'feedback' ? (
                    <FeedbackDetail
                      item={item}
                      saving={saving}
                      onStatus={(status) =>
                        setStatus(item, {
                          kind: 'feedback',
                          id: item.row.id,
                          status,
                        })
                      }
                    />
                  ) : (
                    <CheckDetail
                      item={item}
                      onRecorded={({ item: done, passed, text }) => {
                        onSaved(done, 'change')
                        say({ tone: 'ok', text, stays: !passed })
                      }}
                    />
                  )}
                </div>
              ) : openKey === null ? (
                isReady ? (
                  <div className="list-empty">
                    <InboxIcon size={24} aria-hidden />
                    <p>Nothing is open.</p>
                  </div>
                ) : (
                  <Bones count={5} />
                )
              ) : asked.error ? (
                <LoadError onRetry={asked.retry}>
                  This one could not be loaded. {asked.error}
                </LoadError>
              ) : asked.missing ? (
                <div className="list-empty">
                  <InboxIcon size={24} aria-hidden />
                  <h2>Not found</h2>
                  <p>
                    It has been deleted, or the link is not complete. Choose
                    another one from the list.
                  </p>
                </div>
              ) : (
                <Bones count={5} />
              )}
            </section>
          </InboxPlace>
          <div className="inbox-foot">
            <div className="inbox-note" role="status">
              {notice && hasBar ? (
                <NoticeBar
                  key={notice.id}
                  notice={notice}
                  undoKey={letterKeys ? 'Z' : undefined}
                  onClose={closeNote}
                />
              ) : null}
            </div>
            <div ref={setBar} className="inbox-bar" />
            {isOne ? (
              <div className="inbox-nav on-phone">
                <button type="button" className="link-button" onClick={close}>
                  <ChevronLeft size={18} aria-hidden />
                  Inbox
                </button>
                {steps('')}
              </div>
            ) : null}
          </div>
        </div>
      </div>
      {hasBar ? null : (
        <UndoNotice
          notice={notice}
          undoKey={letterKeys ? 'Z' : undefined}
          onClose={closeNotice}
        />
      )}
    </div>
  )
}

function nameOf(item: InboxItem): string {
  return item.kind === 'reports' ? reportHeading(item.row) : itemTitle(item)
}

/** To the item before and after this one. At an end they stay, and do nothing. */
function StepButtons({
  hasBefore,
  hasNext,
  onStep,
  className,
}: {
  hasBefore: boolean
  hasNext: boolean
  onStep: (by: 1 | -1) => void
  className: string
}) {
  return (
    <span className={`inbox-steps ${className}`}>
      <button
        type="button"
        className="round"
        aria-label="The one before"
        aria-disabled={!hasBefore}
        onClick={() => onStep(-1)}
      >
        <ChevronUp size={18} aria-hidden />
      </button>
      <button
        type="button"
        className="round"
        aria-label="The next one"
        aria-disabled={!hasNext}
        onClick={() => onStep(1)}
      >
        <ChevronDown size={18} aria-hidden />
      </button>
    </span>
  )
}
