'use client'

import { ChevronDown, X } from 'lucide-react'
import { useRef, useState } from 'react'

import { ChoiceMenu } from '@/components/ChoiceMenu'
import { FilterInput } from '@/components/FilterInput'
import { Layer } from '@/components/Layer'
import { PickMenu } from '@/components/PickMenu'
import {
  filterWords,
  waitsForPause,
  type Choice,
  type Filter,
  type FilterField,
} from '@/lib/filterFields'

/** The fields of a filter bar, and how one of them is changed. */
export type FilterFields = {
  /** What is in a field now, applied or not. */
  text: (field: FilterField) => string
  /** `now`: nothing more is coming, so there is no pause to wait for. */
  change: (field: FilterField, text: string, now: boolean) => void
}

const ANY: Choice = { value: '', label: 'Any' }

/**
 * One filter as a button. A press opens its menu or its small form. When it is
 * on it says what is on, and has a cross to take that off.
 */
export function FilterChip({
  filter,
  fields,
  onOpen,
  onDone,
  onOff,
}: {
  filter: Filter
  fields: FilterFields
  onOpen: () => void
  /** Its small form has closed: what was typed in it counts now. */
  onDone: () => void
  /** `button` stays when the cross has gone. There is none on the map's own. */
  onOff: (button: HTMLElement | null, withKeys: boolean) => void
}) {
  const [open, setOpen] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  const isOn = filter.on.length > 0
  const className = isOn ? 'chip is-on' : 'chip'
  const [first] = filter.fields

  if (first?.kind === 'switch') {
    return (
      <button
        type="button"
        className={className}
        aria-pressed={isOn}
        onClick={() => fields.change(first, isOn ? '' : first.whenOn, true)}
      >
        {filter.name}
        {filter.count === undefined ? null : (
          <span className="chip-count">{filter.count}</span>
        )}
      </button>
    )
  }

  const words = filterWords(filter.name, filter.on)
  const isMenu = filter.fields.every((field) => field.kind === 'choice')
  const known = first?.kind === 'text' ? first.known : undefined
  const typed = filter.fields.find((field) => waitsForPause(field.kind))

  function choose(field: FilterField, value: string) {
    fields.change(field, value, true)
    setOpen(false)
  }

  function close() {
    onDone()
    setOpen(false)
  }

  return (
    <span className={className}>
      {first ? (
        <button
          ref={button}
          type="button"
          className="chip-main"
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => {
            onOpen()
            setOpen(true)
          }}
        >
          <span className="chip-words">{words}</span>
          {isOn ? null : <ChevronDown size={15} aria-hidden />}
        </button>
      ) : (
        <span className="chip-main">{words}</span>
      )}
      {isOn ? (
        <button
          type="button"
          className="chip-off"
          aria-label={`Take off ${words}`}
          onClick={(event) => onOff(button.current, event.detail === 0)}
        >
          <X size={15} aria-hidden />
        </button>
      ) : null}
      {first ? (
        <Layer
          open={open}
          onClose={close}
          kind={isMenu || known ? 'menu' : 'form'}
          label={filter.name}
          from={button}
        >
          {isMenu ? (
            <ChoiceMenu
              label={filter.name}
              groups={filter.fields.map((field) => ({
                label: field.label,
                value: fields.text(field),
                options: [ANY, ...(field.kind === 'choice' ? field.options : [])],
                onChoose: (value) => choose(field, value),
              }))}
            />
          ) : known ? (
            <PickMenu
              label={filter.name}
              value={first.value}
              known={known}
              onChoose={(value) => choose(first, value)}
            />
          ) : (
            <form
              onSubmit={(event) => {
                event.preventDefault()
                close()
              }}
            >
              <div className="filter-fields">
                {filter.fields.map((field) => (
                  <FilterInput
                    key={field.name}
                    field={field}
                    label={field.short}
                    text={fields.text(field)}
                    onText={(text) =>
                      fields.change(field, text, !waitsForPause(field.kind))
                    }
                    autoFocus={field === typed}
                  />
                ))}
              </div>
              <button type="submit" className="btn btn-small">
                Done
              </button>
            </form>
          )}
        </Layer>
      ) : null}
    </span>
  )
}
