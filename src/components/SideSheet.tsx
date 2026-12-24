'use client'

import { X } from 'lucide-react'
import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'

import { Layer } from '@/components/Layer'
import { dropSecondPress } from '@/lib/doublePress'
import type { FormProblem } from '@/lib/useFormValues'

/**
 * A form beside the page it changes: at the right of a wide screen, and all of
 * a phone. It asks once before something typed in it is lost.
 */
export function SideSheet({
  open,
  title,
  isDirty,
  busy = false,
  action,
  problem = null,
  onSubmit,
  onClose,
  children,
}: {
  open: boolean
  title: string
  /** Something in it is not saved. */
  isDirty: boolean
  busy?: boolean
  /** The words on the button that saves it. */
  action: string
  /**
   * Why it was not saved. It is said over the buttons, so it is always in view.
   * One about a field is said under that field, and the field gets the focus.
   */
  problem?: FormProblem | null
  onSubmit: () => void
  onClose: () => void
  children: ReactNode
}) {
  const id = useId()
  const form = useRef<HTMLFormElement>(null)
  /** What had the focus last in the form. */
  const field = useRef<HTMLElement | null>(null)
  const asked = useRef(false)

  // "Leave without saving?" It starts afresh each time the sheet opens.
  const [asks, setAsks] = useState(false)
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) setAsks(false)
  }

  // `Layer` is in here, so this comes after it has shown the sheet.
  useLayoutEffect(() => {
    if (!open) {
      asked.current = false
      field.current = null
      return
    }
    const find = (what: string) => form.current?.querySelector<HTMLElement>(what)
    // Other buttons are now where the pressed one was.
    if (asks !== asked.current) dropSecondPress(performance.now())
    if (asks) {
      find('[data-stay]')?.focus()
    } else if (asked.current) {
      const last = field.current?.isConnected ? field.current : null
      const to = last ?? find('[data-autofocus]')
      to?.focus()
    } else if (!window.matchMedia('(any-pointer: coarse)').matches) {
      // Not for a finger: the keyboard would cover half of the form at once.
      find('input, select, textarea')?.focus()
    }
    asked.current = asks
  }, [open, asks])

  useLayoutEffect(() => {
    if (!problem?.field) return
    const named = form.current?.elements.namedItem(problem.field)
    // Ticks that share a name come as a list.
    const wrong = named instanceof RadioNodeList ? named[0] : named
    if (!(wrong instanceof HTMLElement)) return
    wrong.focus()
    // Also what is said under it, or under all of the ticks.
    wrong.closest('.field, .fieldset')?.scrollIntoView({ block: 'nearest' })
  }, [problem])

  /** Closing it once more while it asks means to stay. */
  function leave() {
    if (busy) return
    if (asks) setAsks(false)
    else if (isDirty) setAsks(true)
    else onClose()
  }

  return (
    <Layer open={open} onClose={leave} kind="side" labelledBy={`${id}-title`}>
      <form
        ref={form}
        className="side"
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          if (!busy && !asks) onSubmit()
        }}
      >
        <header className="side-head">
          <h2 id={`${id}-title`} tabIndex={-1} data-autofocus>
            {title}
          </h2>
          <button
            type="button"
            className="round"
            aria-label="Close"
            onClick={leave}
          >
            <X size={18} aria-hidden />
          </button>
        </header>
        <div
          className="side-body"
          onFocus={(event) => {
            field.current = event.target
            // Back in a field: that answers it.
            if (asks) setAsks(false)
          }}
        >
          {children}
        </div>
        {/* The keys keep React from making one button into the other: "Keep
            editing" would be a submit button before its own press is over. */}
        {asks ? (
          <div
            key="leaving"
            className="side-foot is-leaving"
            role="alertdialog"
            aria-labelledby={`${id}-leave`}
            aria-describedby={`${id}-lost`}
          >
            <p>
              <strong id={`${id}-leave`}>Leave without saving?</strong>{' '}
              <span id={`${id}-lost`}>What you typed goes.</span>
            </p>
            <button
              type="button"
              className="btn"
              data-stay
              onClick={() => setAsks(false)}
            >
              Keep editing
            </button>
            <button type="button" className="btn btn-danger" onClick={onClose}>
              Leave
            </button>
          </div>
        ) : (
          <div key="foot" className="side-foot">
            {problem && !problem.field ? (
              <p className="field-error" role="alert">
                {problem.text}
              </p>
            ) : null}
            <button
              type="submit"
              className="btn btn-primary"
              aria-disabled={busy}
            >
              {busy ? 'Saving…' : action}
            </button>
            <button type="button" className="btn" onClick={leave}>
              Cancel
            </button>
          </div>
        )}
      </form>
    </Layer>
  )
}
