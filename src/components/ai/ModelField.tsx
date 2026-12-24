'use client'

import { useLayoutEffect, useRef, useState } from 'react'

import { FormField } from '@/components/FormField'
import type { ModelList } from '@/lib/ai/agentSession'

const OTHER = ' other'

/**
 * A model by name, from the provider's own list. Any id can be typed instead,
 * for a model the list does not have, or when the list cannot be read.
 */
export function ModelField({
  label = 'Model',
  name,
  hint,
  value,
  list,
  emptyLabel,
  error,
  onChange,
  onRetry,
}: {
  label?: string
  /** A form gives the focus to it by this name when it is wrong. */
  name?: string
  hint?: string
  /** Empty: none picked. */
  value: string
  list: ModelList | undefined
  emptyLabel: string
  error?: string | null
  onChange: (model: string) => void
  onRetry: () => void
}) {
  const [typing, setTyping] = useState(false)
  const choices = list?.state === 'ready' ? list.choices : []
  const known = choices.some((choice) => choice.id === value)
  const failed = list?.state === 'failed' ? list.error : null
  const isTyped = typing || failed !== null

  // The list and the field take each other's place, and the focus goes along.
  const control = useRef<HTMLInputElement & HTMLSelectElement>(null)
  const hasFocus = useRef(false)
  const holdFocus = () => {
    hasFocus.current = true
  }
  useLayoutEffect(() => {
    if (hasFocus.current) control.current?.focus()
  }, [isTyped])

  const both = {
    ref: control,
    name,
    className: 'input',
    value,
    onFocus: holdFocus,
    onBlur: () => {
      hasFocus.current = false
    },
  }

  return (
    <FormField
      label={label}
      error={error}
      hint={
        failed ? (
          <>
            <span className="field-error" role="alert">
              {failed}
            </span>{' '}
            <button
              type="button"
              className="link-button"
              onClick={() => {
                holdFocus()
                onRetry()
              }}
            >
              Load the list again
            </button>
          </>
        ) : (
          hint
        )
      }
    >
      {(ties) =>
        isTyped ? (
          <>
            <input
              {...ties}
              {...both}
              placeholder="The model’s id"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              onChange={(event) => onChange(event.target.value.trim())}
            />
            {failed ? null : (
              <button
                type="button"
                className="link-button"
                onClick={() => {
                  holdFocus()
                  setTyping(false)
                }}
              >
                Back to the list
              </button>
            )}
          </>
        ) : (
          <select
            {...ties}
            {...both}
            onChange={(event) => {
              if (event.target.value === OTHER) {
                setTyping(true)
                onChange('')
              } else {
                onChange(event.target.value)
              }
            }}
          >
            <option value="">
              {list?.state === 'ready' ? emptyLabel : 'Loading models…'}
            </option>
            {value && !known ? <option value={value}>{value}</option> : null}
            {choices.map((choice) => (
              <option key={choice.id} value={choice.id}>
                {choice.label}
              </option>
            ))}
            <option value={OTHER}>Type a model’s id…</option>
          </select>
        )
      }
    </FormField>
  )
}
