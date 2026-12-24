'use client'

import { Search } from 'lucide-react'
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'

import { FindBox } from '@/components/FindBox'
import { Layer } from '@/components/Layer'
import { pageHits, withOpened, type Hit } from '@/lib/quickSearch'
import { findPeople, findTasks, useFound } from '@/lib/useFound'

type QuickSearch = {
  show: () => void
  /** A person or a task was opened, so the search can offer it again. */
  opened: (hit: Hit) => void
}

const QuickSearchContext = createContext<QuickSearch>({
  show: () => {},
  opened: () => {},
})

/** What was opened, the newest first. The pages that add to it do not read it. */
const LastOpenedContext = createContext<readonly Hit[]>([])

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
      <LastOpenedContext value={last}>
        {children}
        <Layer
          open={open}
          onClose={() => setOpen(false)}
          kind="search"
          label="Search people and tasks"
        >
          <SearchBox onClose={() => setOpen(false)} />
        </Layer>
      </LastOpenedContext>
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

function SearchBox({ onClose }: { onClose: () => void }) {
  const last = useContext(LastOpenedContext)
  const [text, setText] = useState('')
  const wanted = text.trim()
  const people = useFound(wanted, findPeople)
  const tasks = useFound(wanted, findTasks)
  const failed = [people, tasks].filter((found) => found.failed)

  return (
    <FindBox
      label="Search people, tasks and pages"
      placeholder="Name, email, task or id"
      text={text}
      onText={setText}
      groups={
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
      }
      loading={people.loading || tasks.loading}
      problem={
        failed.length > 0
          ? {
              text: failedWords(people.failed, tasks.failed),
              retry: () => failed.forEach((found) => found.retry()),
            }
          : null
      }
      onClose={onClose}
    />
  )
}

function failedWords(people: boolean, tasks: boolean): string {
  const what = people && tasks ? 'People and tasks' : people ? 'People' : 'Tasks'
  return `${what} could not be searched.`
}

/** Finds one person, to pick and not to open. */
export function PersonPicker({
  open,
  label,
  picked,
  onPick,
  onClose,
}: {
  open: boolean
  /** What picking someone does, such as "Add a person". */
  label: string
  /** The ids of those who are picked already. */
  picked: readonly string[]
  onPick: (person: Hit) => void
  onClose: () => void
}) {
  return (
    <Layer open={open} onClose={onClose} kind="search" label={label}>
      <PersonBox picked={picked} onPick={onPick} onClose={onClose} />
    </Layer>
  )
}

function PersonBox({
  picked,
  onPick,
  onClose,
}: {
  picked: readonly string[]
  onPick: (person: Hit) => void
  onClose: () => void
}) {
  const last = useContext(LastOpenedContext)
  const [text, setText] = useState('')
  const wanted = text.trim()
  // Before anything is typed it finds the newest accounts.
  const people = useFound(wanted, findPeople, { atStart: true })
  const opened = last.filter((hit) => hit.kind === 'person')
  const isPicked = (hit: Hit) => hit.id !== undefined && picked.includes(hit.id)
  const marked = (hits: readonly Hit[]) =>
    hits.map((hit) => (isPicked(hit) ? { ...hit, mark: 'Added' } : hit))

  return (
    <FindBox
      label="Search people"
      placeholder="Name, email or id"
      text={text}
      onText={setText}
      groups={
        wanted
          ? [
              {
                name: 'People',
                hits: marked(people.hits),
                loading: people.loading,
              },
            ]
          : [
              { name: 'Opened last', hits: marked(opened) },
              {
                name: 'Newest accounts',
                hits: marked(
                  people.hits.filter(
                    (hit) => !opened.some((one) => one.href === hit.href),
                  ),
                ),
                loading: people.loading,
              },
            ]
      }
      loading={people.loading}
      problem={
        people.failed
          ? { text: failedWords(true, false), retry: people.retry }
          : null
      }
      onPick={(hit) => {
        if (!isPicked(hit)) onPick(hit)
        onClose()
      }}
      onClose={onClose}
    />
  )
}
