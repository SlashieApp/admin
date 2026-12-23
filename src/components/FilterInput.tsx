'use client'

import { useId, type ChangeEvent } from 'react'

import { fieldError, type FilterField } from '@/lib/filterFields'

/** One field of a filter, in the sheet or in the filter's own small form. */
export function FilterInput({
  field,
  label = field.label,
  text,
  onText,
  autoFocus = false,
}: {
  field: FilterField
  label?: string
  text: string
  onText: (text: string) => void
  autoFocus?: boolean
}) {
  const id = useId()
  const wide = field.wide ? ' is-wide' : ''

  if (field.kind === 'switch') {
    return (
      <label className={`check${wide}`}>
        <input
          type="checkbox"
          checked={text !== ''}
          onChange={(event) => onText(event.target.checked ? field.whenOn : '')}
        />
        {label}
      </label>
    )
  }

  const error = fieldError(field.kind, text)
  const known = field.kind === 'text' ? field.known : undefined
  const control = {
    id,
    className: 'input',
    value: text,
    'data-autofocus': autoFocus || undefined,
    onChange: (event: ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      onText(event.target.value),
  }

  return (
    <div className={`field is-${field.kind}${wide}`}>
      <label htmlFor={id}>{label}</label>
      {field.kind === 'choice' ? (
        <select {...control}>
          <option value="">Any</option>
          {field.options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      ) : (
        <input
          {...control}
          type={field.kind === 'date' ? 'date' : 'text'}
          inputMode={field.kind === 'money' ? 'decimal' : undefined}
          placeholder={field.kind === 'text' ? field.placeholder : undefined}
          list={known ? `${id}-known` : undefined}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
        />
      )}
      {known ? (
        <datalist id={`${id}-known`}>
          {known.map((value) => (
            <option key={value} value={value} />
          ))}
        </datalist>
      ) : null}
      {error ? (
        <span id={`${id}-error`} className="field-error" role="alert">
          {error}
        </span>
      ) : null}
    </div>
  )
}
