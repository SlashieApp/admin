'use client'

import { SlidersHorizontal } from 'lucide-react'
import {
  type FormEvent,
  type MouseEvent,
  type ReactNode,
  useEffect,
  useEffectEvent,
  useId,
  useRef,
  useState,
} from 'react'

import {
  filterFormSeen,
  filterFormSent,
  filterFormTarget,
  showFilters,
  startFilterForm,
  waitsForPause,
} from '@/lib/filterForm'

/** Long enough to finish a word, short enough to feel at once. */
const PAUSE_MS = 350

/**
 * Filters that apply as they are chosen: a menu at once, a typed field after a
 * short pause or on Enter. There is no Apply button. The address is what is
 * applied, so a filtered list can be shared, and Back undoes a filter.
 */
export function FilterToolbar({
  value,
  read,
  children,
  more,
  moreCount = 0,
  onClear,
}: {
  /** The filters in the address, in one string (see `userFilterKey`). */
  value: string
  /** What the fields hold: the same kind of string, and the address to go to. */
  read: (data: FormData) => { value: string; path: string }
  /** The fields people reach for first. */
  children: ReactNode
  /** The rest, behind a button. */
  more?: ReactNode
  /** How many of the rest are on. */
  moreCount?: number
  /** Only while there is something to clear. */
  onClear?: () => void
}) {
  const [form, setForm] = useState(() => startFilterForm(value))
  /** The field being typed in. A new object for every key press. */
  const [typed, setTyped] = useState<{ field: string } | null>(null)
  const [open, setOpen] = useState(moreCount > 0)
  const formRef = useRef<HTMLFormElement>(null)
  const focusAfterClear = useRef(false)
  const moreId = useId()

  const seen = filterFormSeen(form, value)
  if (seen !== form) {
    setForm(seen)
    if (seen.key !== form.key) {
      setTyped(null)
      if (moreCount > 0) setOpen(true)
    }
  }

  function apply(field: string | null) {
    if (!formRef.current) return
    const next = read(new FormData(formRef.current))
    if (next.value === filterFormTarget(form)) return
    showFilters(next.path, field !== null && field === form.typing)
    setForm(filterFormSent(form, next.value, field))
  }

  const applyTyped = useEffectEvent((field: string) => apply(field))
  useEffect(() => {
    if (!typed) return
    const timer = window.setTimeout(() => applyTyped(typed.field), PAUSE_MS)
    return () => window.clearTimeout(timer)
  }, [typed])

  function onChange(event: FormEvent<HTMLFormElement>) {
    const field = event.target as HTMLInputElement | HTMLSelectElement
    if (waitsForPause(field)) {
      setTyped({ field: field.name })
      return
    }
    setTyped(null)
    apply(null)
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setTyped(null)
    apply(typed?.field ?? null)
  }

  function clear(event: MouseEvent<HTMLButtonElement>) {
    // The button goes away with the filters. From the keyboard, go on at the
    // first field instead of the top of the page.
    focusAfterClear.current = event.detail === 0
    onClear?.()
  }

  return (
    <form
      key={form.key}
      ref={(node) => {
        formRef.current = node
        if (!node || !focusAfterClear.current) return
        focusAfterClear.current = false
        node.querySelector<HTMLElement>('input, select')?.focus()
      }}
      className="filter-toolbar"
      role="search"
      aria-label="Filters"
      onChange={onChange}
      onSubmit={onSubmit}
    >
      <div className="filter-row">
        {children}
        <div className="filter-actions">
          {more ? (
            <button
              type="button"
              className="btn"
              aria-expanded={open}
              aria-controls={moreId}
              onClick={() => setOpen(!open)}
            >
              <SlidersHorizontal size={16} aria-hidden />
              {moreCount > 0 ? `More filters (${moreCount})` : 'More filters'}
            </button>
          ) : null}
          {onClear ? (
            <button type="button" className="btn btn-ghost" onClick={clear}>
              Clear
            </button>
          ) : null}
        </div>
      </div>
      {/* Hidden, not gone: a filter that is on still counts while it is shut. */}
      {more ? (
        <div id={moreId} className="filter-grid" hidden={!open}>
          {more}
        </div>
      ) : null}
    </form>
  )
}
