'use client'

import { Search, X } from 'lucide-react'
import type { FormEvent, RefObject } from 'react'

/** The search of a list. It finds as someone types, and at once on Enter. */
export function SearchPill({
  ref,
  label,
  text,
  onText,
  onEnter,
  onEmpty,
}: {
  ref: RefObject<HTMLInputElement | null>
  /** What can be typed: "Title, description or task id". */
  label: string
  text: string
  onText: (text: string) => void
  onEnter: () => void
  onEmpty: () => void
}) {
  function onSubmit(event: FormEvent) {
    event.preventDefault()
    onEnter()
    // The keyboard of a phone lies over what was found.
    if (window.matchMedia('(pointer: coarse)').matches) ref.current?.blur()
  }

  return (
    <form className="search-pill" onSubmit={onSubmit}>
      <Search size={18} aria-hidden />
      <input
        ref={ref}
        type="search"
        aria-label={label}
        placeholder={label}
        enterKeyHint="search"
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        value={text}
        onChange={(event) => onText(event.target.value)}
      />
      {text ? (
        <button
          type="button"
          aria-label="Empty the search"
          onClick={() => {
            onEmpty()
            ref.current?.focus()
          }}
        >
          <X size={16} aria-hidden />
        </button>
      ) : null}
    </form>
  )
}
