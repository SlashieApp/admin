'use client'

import type {
  AdminFindPeopleQuery,
  AdminFindTasksQuery,
} from '@codegen/schema'
import { ClipboardList, Search } from 'lucide-react'
import Link from 'next/link'
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from 'react'

import { Layer } from '@/components/Layer'
import { AdminFindPeople, AdminFindTasks } from '@/graphql/operations'
import { apolloClient } from '@/lib/apollo'
import { initials } from '@/lib/initials'
import {
  HITS_SHOWN,
  nextRow,
  pageHits,
  personHit,
  taskHit,
  withOpened,
  type Hit,
} from '@/lib/quickSearch'
import {
  toAdminTaskListVariables,
  toAdminUserListVariables,
} from '@/lib/search'

type QuickSearch = {
  show: () => void
  /** A person or a task was opened, so the search can offer it again. */
  opened: (hit: Hit) => void
}

const QuickSearchContext = createContext<QuickSearch>({
  show: () => {},
  opened: () => {},
})

/** One search for the whole panel. Ctrl K, or ⌘ K, opens it from any page. */
export function QuickSearchProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false)
  // Names of people: in this tab's memory only, and gone when they log out.
  const [last, setLast] = useState<Hit[]>([])

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key !== 'k' && event.key !== 'K') return
      if (!(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey) return
      event.preventDefault()
      // Not over a question that waits for its answer.
      setOpen((now) => !now && !document.querySelector('dialog[open]'))
    }
    // On the way down: a layer keeps to itself what is pressed in it.
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [])

  const value = useMemo<QuickSearch>(
    () => ({
      show: () => setOpen(true),
      opened: (hit) => setLast((list) => withOpened(list, hit)),
    }),
    [],
  )

  return (
    <QuickSearchContext value={value}>
      {children}
      <Layer
        open={open}
        onClose={() => setOpen(false)}
        kind="search"
        label="Search people and tasks"
      >
        <SearchBox last={last} onClose={() => setOpen(false)} />
      </Layer>
    </QuickSearchContext>
  )
}

/** For the page of a person or a task, once it is known who or what it is. */
export function useOpened(hit: Hit | null | undefined) {
  const { opened } = useContext(QuickSearchContext)
  // The page makes a new one each time it is drawn. What counts is what it says.
  const known = hit ? JSON.stringify(hit) : null
  useEffect(() => {
    if (known) opened(JSON.parse(known) as Hit)
  }, [known, opened])
}

/** A row in the menu, or a round button at the top of a page on a phone. */
export function SearchButton({ compact = false }: { compact?: boolean }) {
  const { show } = useContext(QuickSearchContext)
  if (compact) {
    return (
      <button
        type="button"
        className="round"
        aria-label="Search people and tasks"
        onClick={show}
      >
        <Search size={18} aria-hidden />
      </button>
    )
  }
  const isMac = /mac/i.test(navigator.platform)
  return (
    <button
      type="button"
      className="menu-row menu-find"
      aria-keyshortcuts={isMac ? 'Meta+K' : 'Control+K'}
      onClick={show}
    >
      <Search size={18} aria-hidden />
      <span className="menu-label">Search</span>
      <kbd aria-hidden>{isMac ? '⌘K' : 'Ctrl K'}</kbd>
    </button>
  )
}

async function findPeople(text: string): Promise<Hit[]> {
  const result = await apolloClient.query<AdminFindPeopleQuery>({
    query: AdminFindPeople,
    variables: toAdminUserListVariables(text, HITS_SHOWN),
    fetchPolicy: 'no-cache',
  })
  return result.data?.adminUsers.items.map(personHit) ?? []
}

async function findTasks(text: string): Promise<Hit[]> {
  const result = await apolloClient.query<AdminFindTasksQuery>({
    query: AdminFindTasks,
    variables: toAdminTaskListVariables(text, HITS_SHOWN),
    fetchPolicy: 'no-cache',
  })
  return result.data?.adminTasks.items.map(taskHit) ?? []
}

/** Long enough that a word being typed is one question and not six. */
const PAUSE_MS = 250

type Answer = { text: string; hits: Hit[]; failed: boolean }

const NO_ANSWER: Answer = { text: '', hits: [], failed: false }

/**
 * People and tasks are asked for one by one, so one that fails never empties the
 * other. The last answer stays, dimmed, until the next one is there.
 */
function useFound(text: string, find: (text: string) => Promise<Hit[]>) {
  const [answer, setAnswer] = useState(NO_ANSWER)
  const [tries, setTries] = useState(0)

  useEffect(() => {
    if (!text) return
    let dropped = false
    const timer = window.setTimeout(() => {
      find(text).then(
        (hits) => {
          if (!dropped) setAnswer({ text, hits, failed: false })
        },
        () => {
          if (!dropped) setAnswer({ text, hits: [], failed: true })
        },
      )
    }, PAUSE_MS)
    return () => {
      dropped = true
      window.clearTimeout(timer)
    }
  }, [text, find, tries])

  const retry = useCallback(() => {
    setAnswer(NO_ANSWER)
    setTries((count) => count + 1)
  }, [])

  const loading = answer.text !== text
  return { hits: answer.hits, loading, failed: answer.failed && !loading, retry }
}

type Group = { name: string; hits: Hit[]; loading?: boolean }

function SearchBox({ last, onClose }: { last: Hit[]; onClose: () => void }) {
  const [text, setText] = useState('')
  /** The address of the marked row. The rows can move while someone types. */
  const [marked, setMarked] = useState<string | null>(null)
  const id = useId()
  const wanted = text.trim()
  const people = useFound(wanted, findPeople)
  const tasks = useFound(wanted, findTasks)
  const loading = wanted !== '' && (people.loading || tasks.loading)

  const groups: Group[] = (
    wanted
      ? [
          { name: 'People', ...people },
          { name: 'Tasks', ...tasks },
          { name: 'Go to', hits: pageHits(wanted) },
        ]
      : [
          { name: 'Opened last', hits: last },
          { name: 'Go to', hits: pageHits('') },
        ]
  ).filter((group) => group.hits.length > 0)

  const rows = groups.flatMap((group) =>
    group.hits.map((hit) => ({ hit, stale: group.loading === true })),
  )
  const at = Math.max(
    0,
    rows.findIndex(({ hit }) => hit.href === marked),
  )
  const failed = wanted ? [people, tasks].filter((found) => found.failed) : []
  const nothing =
    wanted !== '' && !loading && rows.length === 0 && failed.length === 0

  const rowId = (row: number) => `${id}-row-${row}`

  function onKeyDown(event: ReactKeyboardEvent) {
    // Enter also ends a word being written in Chinese.
    if (event.nativeEvent.isComposing) return
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const next = nextRow(at, rows.length, event.key)
      setMarked(rows[next]?.hit.href ?? null)
      document.getElementById(rowId(next))?.scrollIntoView({ block: 'nearest' })
    }
    if (event.key === 'Enter') {
      event.preventDefault()
      // A row that is left over from what was typed before is not the answer.
      if (rows[at] && !rows[at].stale) document.getElementById(rowId(at))?.click()
    }
  }

  return (
    <>
      <div className="find-field">
        <Search size={18} aria-hidden />
        <input
          type="text"
          className="find-input"
          role="combobox"
          aria-label="Search people, tasks and pages"
          aria-autocomplete="list"
          aria-expanded={rows.length > 0}
          aria-controls={`${id}-rows`}
          aria-activedescendant={rows.length > 0 ? rowId(at) : undefined}
          placeholder="Name, email, task or id"
          enterKeyHint="go"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          data-autofocus
          value={text}
          onChange={(event) => {
            setText(event.target.value)
            setMarked(null)
          }}
          onKeyDown={onKeyDown}
        />
        <button type="button" className="find-cancel" onClick={onClose}>
          Cancel
        </button>
      </div>
      <div className="find-results">
        <div id={`${id}-rows`} role="listbox" aria-label="Results">
          {groups.map((group) => (
            <div
              key={group.name}
              role="group"
              aria-label={group.name}
              className={group.loading ? 'find-group is-loading' : 'find-group'}
            >
              <p className="find-name" aria-hidden>
                {group.name}
              </p>
              {group.hits.map((hit) => {
                const row = rows.findIndex((one) => one.hit === hit)
                return (
                  <HitRow
                    key={hit.href}
                    id={rowId(row)}
                    hit={hit}
                    marked={row === at}
                    onMark={() => setMarked(hit.href)}
                  />
                )
              })}
            </div>
          ))}
        </div>
        {loading && rows.length === 0 ? (
          <p className="find-none">Searching…</p>
        ) : null}
        {nothing ? (
          <p className="find-none">Nothing matches “{wanted}”.</p>
        ) : null}
        {failed.length > 0 ? (
          <div className="banner banner-error load-error" role="alert">
            <p>{failedWords(people.failed, tasks.failed)}</p>
            <button
              type="button"
              className="btn btn-small"
              onClick={() => failed.forEach((found) => found.retry())}
            >
              Try again
            </button>
          </div>
        ) : null}
        <p className="visually-hidden" role="status">
          {wanted === '' || loading ? '' : countWords(rows.length)}
        </p>
      </div>
    </>
  )
}

function failedWords(people: boolean, tasks: boolean): string {
  const what = people && tasks ? 'People and tasks' : people ? 'People' : 'Tasks'
  return `${what} could not be searched.`
}

function countWords(count: number): string {
  if (count === 0) return 'No results'
  return count === 1 ? '1 result' : `${count} results`
}

/** A real link, so it can also be opened in a new tab. The field keeps the focus. */
function HitRow({
  id,
  hit,
  marked,
  onMark,
}: {
  id: string
  hit: Hit
  marked: boolean
  onMark: () => void
}) {
  return (
    <Link
      id={id}
      href={hit.href}
      prefetch={false}
      role="option"
      aria-selected={marked}
      tabIndex={-1}
      className="find-row"
      onPointerMove={marked ? undefined : onMark}
    >
      <HitIcon hit={hit} />
      <span className="find-words">
        <span>{hit.title}</span>
        {hit.detail ? <span className="meta">{hit.detail}</span> : null}
      </span>
      {hit.mark ? <span className="find-mark">{hit.mark}</span> : null}
    </Link>
  )
}

function HitIcon({ hit }: { hit: Hit }) {
  if (hit.kind === 'person') {
    return (
      <span className="avatar" aria-hidden>
        {initials(hit.title)}
      </span>
    )
  }
  const Icon = hit.icon ?? ClipboardList
  return (
    <span className="find-icon">
      <Icon size={18} aria-hidden />
    </span>
  )
}
