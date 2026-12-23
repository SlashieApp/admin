'use client'

import { Check } from 'lucide-react'

import type { Choice } from '@/lib/filterFields'
import { moveInMenu } from '@/lib/menuKeys'

export type ChoiceGroup = {
  label: string
  value: string
  /** `count`: how many there are of it, when that is known. */
  options: readonly (Choice & { count?: number })[]
  onChoose: (value: string) => void
}

/** What is in a `Layer` of the kind `menu`: one choice from each group. */
export function ChoiceMenu({
  label,
  groups,
  note,
}: {
  label: string
  groups: readonly ChoiceGroup[]
  /** A line under the choices. */
  note?: string
}) {
  // One stop for Tab: what is chosen. The arrow keys go from row to row.
  const [first] = groups
  const start = first?.options.some((option) => option.value === first.value)
    ? first.value
    : first?.options[0]?.value

  return (
    <>
      <div
        role="menu"
        aria-label={label}
        onKeyDown={(event) => moveInMenu(event, '[role=menuitemradio]')}
      >
        {groups.map((group, index) => (
          <div
            key={group.label}
            role="group"
            aria-label={group.label}
            className="layer-group"
          >
            <p className="layer-name" aria-hidden>
              {group.label}
            </p>
            {group.options.map((option) => {
              const checked = option.value === group.value
              const isStart = index === 0 && option.value === start
              return (
                <button
                  key={option.value}
                  type="button"
                  role="menuitemradio"
                  aria-checked={checked}
                  tabIndex={isStart ? 0 : -1}
                  data-autofocus={isStart || undefined}
                  className="layer-row"
                  onClick={() => group.onChoose(option.value)}
                >
                  <span className="layer-row-words">{option.label}</span>
                  {option.count === undefined ? null : (
                    <span className="layer-row-count">{option.count}</span>
                  )}
                  {checked ? <Check size={16} aria-hidden /> : null}
                </button>
              )
            })}
          </div>
        ))}
      </div>
      {note ? <p className="layer-note">{note}</p> : null}
    </>
  )
}
