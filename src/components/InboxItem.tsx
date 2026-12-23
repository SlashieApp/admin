'use client'

import {
  Ellipsis,
  Link2,
  Sparkles,
  type LucideIcon,
} from 'lucide-react'
import {
  createContext,
  useContext,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'

import { ActionMenu, type MenuAction } from '@/components/ActionMenu'
import { Layer } from '@/components/Layer'
import { LoadError } from '@/components/LoadError'
import { useAgent } from '@/lib/ai/agent'
import type { AgentQuestion } from '@/lib/ai/questions'
import { itemShow, itemState, toEntry, type InboxItem } from '@/lib/inbox'
import { itemPath } from '@/lib/inboxAddress'
import { inboxDrafts } from '@/lib/inboxDrafts'
import { INBOX_KINDS } from '@/lib/inboxKinds'
import type { useOpenRow } from '@/lib/useOpenRow'
import { londonToday } from '@/lib/workingDays'

/** What an open item gets from the Inbox round it. */
type Place = {
  /**
   * Where the buttons go. The bar at the foot stays while the item in it
   * changes: what was just saved is said there, and has to be read out.
   */
  bar: HTMLElement | null
  /** The end of a double click, or a press that was meant for the item before. */
  isStray: (event: MouseEvent) => boolean
  hasLetterKeys: boolean
  /** Says something in the bar. */
  say: (text: string, tone?: 'ok' | 'error') => void
}

export const InboxPlace = createContext<Place>({
  bar: null,
  isStray: () => false,
  hasLetterKeys: false,
  say: () => {},
})

/** What is typed for one item (`inboxDrafts`). */
export function useDraft<T extends object>(key: string, start: T) {
  const [draft, setDraft] = useState<T>(() => inboxDrafts.of<T>(key) ?? start)
  function change(patch: Partial<T>) {
    const next = { ...draft, ...patch }
    inboxDrafts.keep(key, next)
    setDraft(next)
  }
  return [draft, change] as const
}

/** The first line of an item: its kind, when it is due and what it is about. */
export function ItemTop({
  item,
  children,
}: {
  item: InboxItem
  children: ReactNode
}) {
  const { due, dueWords, isDue } = toEntry(item, londonToday())
  const show = itemShow(item)
  return (
    <p className="inbox-top">
      <span className="pill">{INBOX_KINDS[item.kind].name}</span>
      {due ? (
        <span className={isDue ? 'inbox-due is-due' : 'inbox-due'}>
          {dueWords}
        </span>
      ) : null}
      {show === 'reviewed' ? (
        <span className="pill">{itemState(item)}</span>
      ) : null}
      <span className="meta">{children}</span>
    </p>
  )
}

/** Someone's own words, as they wrote them. */
export function Said({ who, words }: { who: ReactNode; words: string }) {
  return (
    <div className="inbox-said">
      <p className="meta">{who}</p>
      <blockquote>{words}</blockquote>
    </div>
  )
}

/** Facts in as many columns as fit. What is null is left out. */
export function Facts({
  facts,
}: {
  facts: readonly (readonly [label: string, value: ReactNode] | null)[]
}) {
  return (
    <dl className="inbox-facts">
      {facts.map((fact) =>
        fact ? (
          <div key={fact[0]}>
            <dt>{fact[0]}</dt>
            <dd>{fact[1]}</dd>
          </div>
        ) : null,
      )}
    </dl>
  )
}

/** A part of an item that has to be read first. */
export function LoadedPart<T>({
  part,
  loading,
  failed,
  gone,
  children,
}: {
  part: Pick<
    ReturnType<typeof useOpenRow<T>>,
    'row' | 'loading' | 'error' | 'retry'
  >
  loading: string
  failed: string
  /** There is none any more. */
  gone: string
  children: (row: NonNullable<T>) => ReactNode
}) {
  if (part.row) return children(part.row)
  if (part.loading) return <p className="muted">{loading}</p>
  if (part.error) {
    return (
      <LoadError onRetry={part.retry}>
        {failed} {part.error}
      </LoadError>
    )
  }
  return <p className="muted">{gone}</p>
}

/** The menu of an item: what every item has, and its own things in between. */
export function useItemMenu(
  item: InboxItem,
  question: AgentQuestion,
  own: readonly (MenuAction | null)[],
): MenuAction[] {
  const session = useAgent()
  const { say } = useContext(InboxPlace)

  async function copyLink() {
    const link = new URL(itemPath(item.kind, item.row.id), window.location.origin)
    try {
      await navigator.clipboard.writeText(link.href)
      say('Copied the link.')
    } catch {
      say('Could not copy the link.', 'error')
    }
  }

  return [
    {
      label: 'Ask AI about this',
      icon: Sparkles,
      onChoose: () => void session.analyse(question),
    },
    ...own.filter((action) => action !== null),
    {
      label: 'Copy a link to this',
      icon: Link2,
      onChoose: () => void copyLink(),
    },
  ]
}

/** The buttons of the open item. They stay at the foot of it. */
export function ItemBar({
  children,
  menu = [],
}: {
  children?: ReactNode
  menu?: readonly MenuAction[]
}) {
  const { bar } = useContext(InboxPlace)
  if (!bar) return null
  return createPortal(
    <>
      {children}
      {menu.length > 0 ? <MoreForItem actions={menu} /> : null}
    </>,
    bar,
  )
}

/** A button in the bar. Its letter does the same (`Inbox`). */
export function BarButton({
  letter,
  primary = false,
  busy = false,
  onPress,
  children,
}: {
  letter?: 'R' | 'D'
  primary?: boolean
  busy?: boolean
  onPress: () => void
  children: ReactNode
}) {
  const { isStray, hasLetterKeys } = useContext(InboxPlace)
  const shown = hasLetterKeys ? letter : undefined
  return (
    <button
      type="button"
      className={primary ? 'btn btn-primary' : 'btn'}
      aria-disabled={busy}
      aria-keyshortcuts={shown}
      onClick={(event) => {
        if (!busy && !isStray(event)) onPress()
      }}
    >
      {children}
      {shown ? <kbd aria-hidden>{shown}</kbd> : null}
    </button>
  )
}

/** The same as a link, such as one to the email app. */
export function BarLink({
  href,
  letter,
  icon: Icon,
  busy = false,
  onPress,
  children,
}: {
  href: string
  letter?: 'R' | 'D'
  icon: LucideIcon
  busy?: boolean
  onPress: () => void
  children: ReactNode
}) {
  const { isStray, hasLetterKeys } = useContext(InboxPlace)
  const shown = hasLetterKeys ? letter : undefined
  return (
    <a
      href={href}
      className="btn btn-primary"
      aria-disabled={busy || undefined}
      aria-keyshortcuts={shown}
      onClick={(event) => {
        if (busy || isStray(event)) event.preventDefault()
        else onPress()
      }}
    >
      <Icon size={16} aria-hidden />
      {children}
      {shown ? <kbd aria-hidden>{shown}</kbd> : null}
    </a>
  )
}

function MoreForItem({ actions }: { actions: readonly MenuAction[] }) {
  const button = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const label = 'More for this one'
  return (
    <>
      <button
        ref={button}
        type="button"
        className="round inbox-more"
        aria-label={label}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        <Ellipsis size={18} aria-hidden />
      </button>
      <Layer
        open={open}
        onClose={() => setOpen(false)}
        kind="menu"
        label={label}
        from={button}
      >
        <ActionMenu
          label={label}
          actions={actions}
          onDone={() => setOpen(false)}
        />
      </Layer>
    </>
  )
}
