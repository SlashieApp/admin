'use client'

import { Check } from 'lucide-react'
import { useId, useState, type KeyboardEvent } from 'react'

import { menuMove, pickRows } from '@/lib/menuKeys'

/**
 * What is in a `Layer` of the kind `menu` when there are many choices, and any
 * other text will do as well. The field keeps the focus: typing narrows the
 * rows, the arrow keys go through them and Enter takes the marked one.
 */
export function PickMenu({
  label,
  value,
  known,
  onChoose,
}: {
  label: string
  value: string
  known: readonly string[]
  onChoose: (value: string) => void
}) {
  const id = useId()
  const [text, setText] = useState('')
  const rows = pickRows(known, value, text)
  const [at, setAt] = useState(() =>
    Math.max(0, rows.findIndex((row) => row.value === value)),
  )
  const rowId = (row: number) => `${id}-${row}`

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    // Enter also ends a word being written in Chinese.
    if (event.nativeEvent.isComposing) return
    if (event.key === 'Enter') {
      event.preventDefault()
      const row = rows[at]
      if (row) onChoose(row.value)
      return
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    event.preventDefault()
    const next = menuMove(event.key, at, rows.map((row) => row.label)) ?? 0
    setAt(next)
    document.getElementById(rowId(next))?.scrollIntoView({ block: 'nearest' })
  }

  return (
    <>
      <div className="layer-find">
        <input
          type="text"
          className="input"
          role="combobox"
          aria-label={label}
          aria-autocomplete="list"
          aria-expanded
          aria-controls={`${id}-rows`}
          aria-activedescendant={rowId(at)}
          placeholder="Type to find one"
          enterKeyHint="done"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          data-autofocus
          value={text}
          onChange={(event) => {
            setText(event.target.value)
            setAt(0)
          }}
          onKeyDown={onKeyDown}
        />
      </div>
      <div id={`${id}-rows`} role="listbox" aria-label={label}>
        {rows.map((row, index) => (
          <div
            key={row.value}
            id={rowId(index)}
            role="option"
            aria-selected={index === at}
            className="layer-row"
            onPointerMove={index === at ? undefined : () => setAt(index)}
            onClick={() => onChoose(row.value)}
          >
            <span className="layer-row-words">{row.label}</span>
            {row.value === value ? <Check size={16} aria-hidden /> : null}
          </div>
        ))}
      </div>
    </>
  )
}
