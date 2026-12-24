'use client'

import { useId, type ComponentProps, type ReactNode } from 'react'

/** What ties a control to the words around it. */
type Ties = {
  id: string
  'aria-invalid': true | undefined
  'aria-describedby': string | undefined
}

/** A control with its name over it, and a hint and what is wrong under it. */
export function FormField({
  label,
  hint,
  error,
  children,
}: {
  label: string
  hint?: ReactNode
  error?: string | null
  children: (ties: Ties) => ReactNode
}) {
  const id = useId()
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`]
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children({
        id,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': describedBy.filter(Boolean).join(' ') || undefined,
      })}
      {hint ? (
        <span id={`${id}-hint`} className="field-hint">
          {hint}
        </span>
      ) : null}
      {error ? (
        <span id={`${id}-error`} className="field-error" role="alert">
          {error}
        </span>
      ) : null}
    </div>
  )
}

/** One line of text, a number or a date. */
export function TextField({
  label,
  hint,
  error,
  onChange,
  ...input
}: {
  /** A form gives the focus to the field that is wrong by this name. */
  name: string
  label: string
  hint?: ReactNode
  value: string
  error?: string | null
  onChange: (value: string) => void
} & Pick<
  ComponentProps<'input'>,
  | 'type'
  | 'inputMode'
  | 'maxLength'
  | 'placeholder'
  | 'autoComplete'
  | 'disabled'
  | 'onBlur'
>) {
  return (
    <FormField label={label} hint={hint} error={error}>
      {(ties) => (
        <input
          {...input}
          {...ties}
          className="input"
          onChange={(event) => onChange(event.target.value)}
        />
      )}
    </FormField>
  )
}
