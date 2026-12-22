'use client'

import { useId, useState } from 'react'

import type { ModelList } from '@/lib/ai/agentSession'

const OTHER = ' other'

/**
 * A model by name, from the provider's own list. Any id can be typed instead,
 * for a model the list does not have, or when the list cannot be read.
 */
export function ModelField({
  label = 'Model',
  value,
  list,
  emptyLabel,
  onChange,
  onRetry,
}: {
  label?: string
  /** Empty: none picked. */
  value: string
  list: ModelList | undefined
  emptyLabel: string
  onChange: (model: string) => void
  onRetry: () => void
}) {
  const id = useId()
  const [typing, setTyping] = useState(false)
  const choices = list?.state === 'ready' ? list.choices : []
  const known = choices.some((choice) => choice.id === value)

  if (typing || list?.state === 'failed') {
    return (
      <div className="field">
        <label htmlFor={id}>{label}</label>
        <input
          id={id}
          className="input"
          value={value}
          placeholder="The model’s id"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          onChange={(event) => onChange(event.target.value.trim())}
        />
        {list?.state === 'failed' ? (
          <p className="field-error" role="alert">
            {list.error}{' '}
            <button type="button" className="link-button" onClick={onRetry}>
              Load the list again
            </button>
          </p>
        ) : (
          <button type="button" className="link-button" onClick={() => setTyping(false)}>
            Back to the list
          </button>
        )}
      </div>
    )
  }

  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select
        id={id}
        className="input"
        value={value}
        onChange={(event) => {
          if (event.target.value === OTHER) {
            setTyping(true)
            onChange('')
          } else {
            onChange(event.target.value)
          }
        }}
      >
        <option value="">{list?.state === 'ready' ? emptyLabel : 'Loading models…'}</option>
        {value && !known ? <option value={value}>{value}</option> : null}
        {choices.map((choice) => (
          <option key={choice.id} value={choice.id}>
            {choice.label}
          </option>
        ))}
        <option value={OTHER}>Type a model’s id…</option>
      </select>
    </div>
  )
}
