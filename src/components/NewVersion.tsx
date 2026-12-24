'use client'

import { CircleArrowUp } from 'lucide-react'

import { Question } from '@/components/ConfirmAction'
import { STEP_MS } from '@/lib/backStep'

/*
 * A newer version of the panel is out. An installed app can stay open for days
 * and has no reload button, so the menu offers it: there it covers no button of
 * the page. It never loads by itself, as someone may be typing.
 */

/** A row in the menu, or in what More opens. */
export function UpdateButton({
  layer = false,
  onPress,
}: {
  layer?: boolean
  onPress: () => void
}) {
  return (
    <button
      type="button"
      className={layer ? 'layer-row is-update' : 'menu-row menu-update'}
      aria-haspopup="dialog"
      onClick={onPress}
    >
      <CircleArrowUp size={18} aria-hidden />
      {layer ? (
        'Update to the new version'
      ) : (
        <span className="menu-label">Update</span>
      )}
    </button>
  )
}

/** On More, where that row is behind it. */
export function UpdateDot() {
  return (
    <>
      <span className="update-dot" aria-hidden />
      <span className="visually-hidden">, a new version is ready</span>
    </>
  )
}

export function UpdateQuestion({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}) {
  return (
    <Question
      open={open}
      about="Update Slashie Admin?"
      text="A new version is ready. The page loads again, so save what you are typing first."
      yes="Update"
      // On a phone, closing the question takes a step back in the history first.
      onYes={() => window.setTimeout(() => window.location.reload(), STEP_MS)}
      onClose={onClose}
    />
  )
}
