'use client'

import { ChevronDown, X } from 'lucide-react'
import {
  useLayoutEffect,
  useRef,
  useState,
  type ChangeEvent,
  type ReactNode,
} from 'react'

import { FormField } from '@/components/FormField'
import type { ModelList } from '@/lib/ai/agentSession'

/** The way to type an id. No model has one that starts with a space. */
const OTHER = ' other'

type Choice = {
  /** Empty: none picked. */
  value: string
  list: ModelList | undefined
  emptyLabel: string
  onChange: (model: string) => void
  onRetry: () => void
}

/**
 * A model by name, from the provider's own list. Any id can be typed instead,
 * for a model the list does not have, or when the list cannot be read.
 */
function useModelChoice({ value, list, emptyLabel, onChange, onRetry }: Choice) {
  const [typing, setTyping] = useState(false)
  const choices = list?.state === 'ready' ? list.choices : []
  const known = choices.find((choice) => choice.id === value)
  const failed = list?.state === 'failed' ? list.error : null
  const isTyped = typing || failed !== null
  const nothing = list?.state === 'ready' ? emptyLabel : 'Loading models…'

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
    value,
    onFocus: holdFocus,
    onBlur: () => {
      hasFocus.current = false
    },
  }
  return {
    isTyped,
    failed,
    /** What is picked, as the list calls it. */
    name: known?.label || value || nothing,
    input: {
      ...both,
      placeholder: 'The model’s id',
      autoCapitalize: 'off',
      autoCorrect: 'off',
      spellCheck: false,
      onChange: (event: ChangeEvent<HTMLInputElement>) =>
        onChange(event.target.value.trim()),
    },
    select: {
      ...both,
      onChange: (event: ChangeEvent<HTMLSelectElement>) => {
        const picked = event.target.value
        if (picked === OTHER) setTyping(true)
        onChange(picked === OTHER ? '' : picked)
      },
      children: (
        <>
          <option value="">{nothing}</option>
          {value && !known ? <option value={value}>{value}</option> : null}
          {choices.map((choice) => (
            <option key={choice.id} value={choice.id}>
              {choice.label}
            </option>
          ))}
          <option value={OTHER}>Type a model’s id…</option>
        </>
      ),
    },
    backToList() {
      holdFocus()
      setTyping(false)
    },
    retry() {
      holdFocus()
      onRetry()
    },
  }
}

/** The model in a form. */
export function ModelField({
  label,
  name,
  hint,
  error,
  ...choice
}: Choice & {
  label: string
  /** The form gives the focus to it by this name when it is wrong. */
  name: string
  hint?: string
  error?: string | null
}) {
  const { isTyped, failed, input, select, backToList, retry } =
    useModelChoice(choice)
  return (
    <FormField
      label={label}
      error={error}
      hint={failed ? <ListFailed why={failed} onRetry={retry} /> : hint}
    >
      {(ties) =>
        isTyped ? (
          <>
            <input {...ties} {...input} name={name} className="input" />
            {failed ? null : (
              <button
                type="button"
                className="link-button"
                onClick={backToList}
              >
                Back to the list
              </button>
            )}
          </>
        ) : (
          <select {...ties} {...select} name={name} className="input" />
        )
      }
    </FormField>
  )
}

/** The model in the chat. */
export function ModelPill(choice: Choice) {
  const { isTyped, failed, name, input, select, backToList, retry } =
    useModelChoice(choice)
  return (
    <>
      {isTyped ? (
        <span className="agent-pick is-typed">
          <input {...input} aria-label="The model’s id" />
          {failed ? null : (
            <button
              type="button"
              aria-label="Back to the list"
              onClick={backToList}
            >
              <X size={16} aria-hidden />
            </button>
          )}
        </span>
      ) : (
        <PickPill name={name}>
          <select {...select} aria-label="Model" />
        </PickPill>
      )}
      {failed ? (
        <p>
          <ListFailed why={failed} onRetry={retry} />
        </p>
      ) : null}
    </>
  )
}

/**
 * Shows the name of what is picked, however much more the list says of it. The
 * list itself lies over it unseen, so a press anywhere on it opens that.
 */
export function PickPill({
  name,
  children,
}: {
  name: string
  children: ReactNode
}) {
  return (
    <span className="agent-pick">
      <span className="cut" aria-hidden>
        {name}
      </span>
      <ChevronDown size={16} aria-hidden />
      {children}
    </span>
  )
}

function ListFailed({ why, onRetry }: { why: string; onRetry: () => void }) {
  return (
    <>
      <span className="field-error" role="alert">
        {why}
      </span>{' '}
      <button type="button" className="link-button" onClick={onRetry}>
        Load the list again
      </button>
    </>
  )
}
