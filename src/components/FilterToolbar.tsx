'use client'

import { SlidersHorizontal, X } from 'lucide-react'
import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from 'react'

import { FilterChip, type FilterFields } from '@/components/FilterChip'
import { FilterInput } from '@/components/FilterInput'
import { Layer } from '@/components/Layer'
import { SearchPill } from '@/components/SearchPill'
import {
  filterWords,
  waitsForPause,
  type FieldData,
  type Filter,
} from '@/lib/filterFields'
import {
  filterFormSeen,
  filterFormSent,
  filterFormTarget,
  showFilters,
  startFilterForm,
} from '@/lib/filterForm'

/** What people have put in the fields since the address last set them, by name. */
type Draft = Readonly<Record<string, string>>

/** Long enough to finish a word, short enough to feel at once. */
const PAUSE_MS = 350

/**
 * Filters that apply as they are chosen: a choice at once, a typed field after a
 * short pause or on Enter. There is no Apply button. The address is what is
 * applied, so a filtered list can be shared, and Back undoes a filter.
 *
 * Where there is room each filter is a button. Where there is not, they are all
 * in one sheet behind one round button, and small tags say which are on. A bar
 * with no search has only a few filters, and keeps their buttons at every width.
 */
export function FilterToolbar({
  label,
  value,
  read,
  search,
  filters,
  result,
  children,
}: {
  /** What is filtered here, for a screen reader. */
  label: string
  /** The filters in the address, in one string (see `userFilterKey`). */
  value: string
  /** What the changed fields ask for: that kind of string, and its address. */
  read: (data: FieldData) => { value: string; path: string }
  search?: { name: string; value: string; label: string }
  /** None for a search alone. */
  filters: readonly Filter[]
  /** On the green button of the sheet: "Show 10 tasks". */
  result?: string
  /** On a line of its own under the search. */
  children?: ReactNode
}) {
  const [form, setForm] = useState(() => startFilterForm(value))
  const [draft, setDraft] = useState<Draft>({})
  /** The field someone is typing in. A new object for each key they press. */
  const [typed, setTyped] = useState<{ name: string } | null>(null)
  const [sheet, setSheet] = useState(false)
  const searchField = useRef<HTMLInputElement>(null)
  const sheetButton = useRef<HTMLButtonElement>(null)

  const seen = filterFormSeen(form, value)
  if (seen !== form) {
    setForm(seen)
    if (seen.key !== form.key) {
      setDraft({})
      setTyped(null)
    }
  }

  function apply(next: Draft, typedIn: string | null) {
    const data = new FormData()
    for (const [name, text] of Object.entries(next)) data.set(name, text)
    const asked = read(data)
    if (asked.value === filterFormTarget(form)) return
    showFilters(asked.path, typedIn !== null && typedIn === form.typing)
    setForm(filterFormSent(form, asked.value, typedIn))
  }

  const applyTyped = useEffectEvent((name: string) => apply(draft, name))
  useEffect(() => {
    if (!typed) return
    const timer = window.setTimeout(() => applyTyped(typed.name), PAUSE_MS)
    return () => window.clearTimeout(timer)
  }, [typed])

  function change(name: string, text: string, now: boolean) {
    const next = { ...draft, [name]: text }
    setDraft(next)
    setTyped(now ? null : { name })
    if (now) apply(next, null)
  }

  /** On Enter, and when a sheet or a small form closes. */
  function finish() {
    if (!typed) return
    setTyped(null)
    apply(draft, typed.name)
  }

  function empty(names: readonly string[]) {
    const next = { ...draft }
    for (const name of names) next[name] = ''
    setDraft(next)
    setTyped(null)
    apply(next, null)
  }

  /** What was typed and is no filter, such as "abc" for an amount, is let go. */
  function startAgain() {
    if (!typed && form.sent.length === 0) setDraft({})
  }

  function clear() {
    empty([
      ...(search ? [search.name] : []),
      ...filters.flatMap((filter) => [
        ...filter.fields.map((field) => field.name),
        ...filter.on.flatMap((part) => part.fields),
      ]),
    ])
  }

  /** The button goes with what it clears. With keys the focus needs a place. */
  function clearHere(event: MouseEvent, next: HTMLElement | null) {
    clear()
    if (event.detail === 0) next?.focus()
  }

  const fields: FilterFields = {
    text: (field) => draft[field.name] ?? field.value,
    change: (field, text, now) => change(field.name, text, now),
  }
  const tags = filters.flatMap((filter) =>
    filter.on.map((part) => ({
      words: filterWords(filter.name, [part]),
      names: part.fields,
    })),
  )

  function closeSheet() {
    finish()
    setSheet(false)
  }

  return (
    <div
      className={search ? 'filters' : 'filters is-few'}
      role="search"
      aria-label={label}
    >
      <div className="filter-bar">
        {search ? (
          <SearchPill
            ref={searchField}
            label={search.label}
            text={draft[search.name] ?? search.value}
            onText={(text) => change(search.name, text, false)}
            onEnter={finish}
            onEmpty={() => empty([search.name])}
          />
        ) : null}
        <div className="chips">
          {filters.map((filter) => (
            <FilterChip
              key={filter.name}
              filter={filter}
              fields={fields}
              onOpen={startAgain}
              onDone={finish}
              onOff={(button, withKeys) => {
                empty(filter.on.flatMap((part) => part.fields))
                if (withKeys) (button ?? searchField.current)?.focus()
              }}
            />
          ))}
          {tags.length > 0 ? (
            <button
              type="button"
              className="link-button chips-clear"
              onClick={(event) => clearHere(event, searchField.current)}
            >
              Clear
            </button>
          ) : null}
        </div>
        {search && filters.length > 0 ? (
          <button
            ref={sheetButton}
            type="button"
            className="round filters-open"
            aria-haspopup="dialog"
            aria-expanded={sheet}
            aria-label={tags.length > 0 ? `Filters, ${tags.length} on` : 'Filters'}
            onClick={() => {
              startAgain()
              setSheet(true)
            }}
          >
            <SlidersHorizontal size={18} aria-hidden />
            {tags.length > 0 ? (
              <span className="round-count" aria-hidden>
                {tags.length}
              </span>
            ) : null}
          </button>
        ) : null}
      </div>
      {children}
      {search && tags.length > 0 ? (
        <div className="filter-tags">
          {tags.map(({ words, names }) => (
            <button
              key={names.join()}
              type="button"
              className="filter-tag"
              aria-label={`Take off ${words}`}
              onClick={(event) => {
                empty(names)
                if (event.detail === 0) sheetButton.current?.focus()
              }}
            >
              <span className="chip-words">{words}</span>
              <X size={14} aria-hidden />
            </button>
          ))}
          <button
            type="button"
            className="link-button chips-clear"
            onClick={(event) => clearHere(event, sheetButton.current)}
          >
            Clear
          </button>
        </div>
      ) : null}
      {search ? (
        <Layer open={sheet} onClose={closeSheet} kind="sheet" label="Filters">
          <form
            onSubmit={(event) => {
              event.preventDefault()
              closeSheet()
            }}
          >
            <h2 tabIndex={-1} data-autofocus>
              Filters
            </h2>
            <div className="filter-fields">
              {filters
                .flatMap((filter) => filter.fields)
                .map((field) => (
                  <FilterInput
                    key={field.name}
                    field={field}
                    text={fields.text(field)}
                    onText={(text) =>
                      fields.change(field, text, !waitsForPause(field.kind))
                    }
                  />
                ))}
            </div>
            <div className="sheet-foot">
              <button type="submit" className="btn btn-primary">
                {result}
              </button>
              <button type="button" className="btn" onClick={clear}>
                Clear
              </button>
            </div>
          </form>
        </Layer>
      ) : null}
    </div>
  )
}
