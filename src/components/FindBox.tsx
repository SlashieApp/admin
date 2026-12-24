'use client'

import { ClipboardList, Search } from 'lucide-react'
import Link from 'next/link'
import { useId, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react'

import { initials } from '@/lib/initials'
import { nextRow, type Hit } from '@/lib/quickSearch'

/** What was found of one kind. While it loads, its rows are the answer before. */
export type HitGroup = {
  name: string
  hits: readonly Hit[]
  loading?: boolean
}

/**
 * A field, and under it what was found for it. The focus stays in the field: the
 * arrows move the mark, and Enter takes the row that has it. It fills a `Layer`
 * of the kind `search`.
 */
export function FindBox({
  label,
  placeholder,
  text,
  onText,
  groups,
  loading,
  problem,
  onPick,
  onClose,
}: {
  /** What the field searches, for a screen reader. */
  label: string
  placeholder: string
  text: string
  onText: (text: string) => void
  groups: readonly HitGroup[]
  loading: boolean
  /** What could not be searched. */
  problem: { text: string; retry: () => void } | null
  /** Takes the row. Without it a row is a link. */
  onPick?: (hit: Hit) => void
  onClose: () => void
}) {
  /** The address of the marked row. The rows can move while someone types. */
  const [marked, setMarked] = useState<string | null>(null)
  const id = useId()
  const wanted = text.trim()

  const shown = groups.filter((group) => group.hits.length > 0)
  const rows = shown.flatMap((group) =>
    group.hits.map((hit) => ({ hit, stale: group.loading === true })),
  )
  const at = Math.max(
    0,
    rows.findIndex(({ hit }) => hit.href === marked),
  )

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
          aria-label={label}
          aria-autocomplete="list"
          aria-expanded={rows.length > 0}
          aria-controls={`${id}-rows`}
          aria-activedescendant={rows.length > 0 ? rowId(at) : undefined}
          placeholder={placeholder}
          enterKeyHint="go"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          data-autofocus
          value={text}
          onChange={(event) => {
            onText(event.target.value)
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
          {shown.map((group) => (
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
                    onPick={onPick && (() => onPick(hit))}
                  />
                )
              })}
            </div>
          ))}
        </div>
        {loading && rows.length === 0 ? (
          <p className="find-none">Searching…</p>
        ) : null}
        {rows.length === 0 && wanted && !loading && !problem ? (
          <p className="find-none">Nothing matches “{wanted}”.</p>
        ) : null}
        {problem ? (
          <div className="banner banner-error load-error" role="alert">
            <p>{problem.text}</p>
            <button
              type="button"
              className="btn btn-small"
              onClick={problem.retry}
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

function countWords(count: number): string {
  if (count === 0) return 'No results'
  return count === 1 ? '1 result' : `${count} results`
}

/**
 * A real link, so it can also be opened in a new tab. Or a button, where it is
 * picked and not opened. The field keeps the focus.
 */
function HitRow({
  id,
  hit,
  marked,
  onMark,
  onPick,
}: {
  id: string
  hit: Hit
  marked: boolean
  onMark: () => void
  onPick?: () => void
}) {
  const row = {
    id,
    role: 'option',
    'aria-selected': marked,
    tabIndex: -1,
    className: 'find-row',
    onPointerMove: marked ? undefined : onMark,
  }
  const inIt = (
    <>
      <HitIcon hit={hit} />
      <span className="find-words">
        <span>{hit.title}</span>
        {hit.detail ? <span className="meta">{hit.detail}</span> : null}
      </span>
      {hit.mark ? <span className="find-mark">{hit.mark}</span> : null}
    </>
  )
  return onPick ? (
    <button {...row} type="button" onClick={onPick}>
      {inIt}
    </button>
  ) : (
    <Link {...row} href={hit.href} prefetch={false}>
      {inIt}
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
