'use client'

import { useId, useState } from 'react'

import { Layer } from '@/components/Layer'

type Props = {
  /** Trigger button text, also the confirm button text unless `confirmLabel` is set. */
  label: string
  /** Shown on the trigger while `busy`. */
  busyLabel?: string
  confirmLabel?: string
  /** Who or what it is about, as the question's heading. Else it is the label. */
  about?: string
  /** The question the admin answers before anything is sent. */
  confirmText: string
  busy?: boolean
  danger?: boolean
  /** The green button. A page has one. */
  primary?: boolean
  /** Called first. False: something has to be put right, so nothing is asked. */
  canAsk?: () => boolean
  onConfirm: () => void
}

/**
 * A button that asks before it acts. The question lies over the page with the
 * focus on Cancel, so a stray press or Enter never changes anything.
 */
export function ConfirmAction({
  label,
  busyLabel = 'Updating…',
  confirmLabel,
  about,
  confirmText,
  busy = false,
  danger = false,
  primary = false,
  canAsk,
  onConfirm,
}: Props) {
  const [open, setOpen] = useState(false)

  // Not `disabled` while busy: a disabled button loses the focus it just got back.
  return (
    <>
      <button
        type="button"
        className={
          danger ? 'btn btn-danger' : primary ? 'btn btn-primary' : 'btn'
        }
        aria-disabled={busy}
        aria-haspopup="dialog"
        onClick={() => {
          if (!busy && (!canAsk || canAsk())) setOpen(true)
        }}
      >
        {busy ? busyLabel : label}
      </button>
      <Question
        open={open}
        about={about ?? label}
        text={confirmText}
        yes={confirmLabel ?? label}
        danger={danger}
        busy={busy}
        onYes={onConfirm}
        onClose={() => setOpen(false)}
      />
    </>
  )
}

/** The question on its own, for what is asked from a menu or a form. */
export function Question({
  open,
  about,
  text,
  yes,
  danger = false,
  busy = false,
  onYes,
  onClose,
}: {
  open: boolean
  about: string
  text: string
  /** The words on the button that does it. */
  yes: string
  danger?: boolean
  busy?: boolean
  onYes: () => void
  onClose: () => void
}) {
  const id = useId()
  return (
    <Layer
      open={open}
      onClose={onClose}
      kind="question"
      role="alertdialog"
      labelledBy={`${id}-about`}
      describedBy={`${id}-text`}
    >
      <h2 id={`${id}-about`}>{about}</h2>
      <p id={`${id}-text`}>{text}</p>
      <div className="layer-actions">
        <button
          type="button"
          className={danger ? 'btn btn-danger-yes' : 'btn btn-primary'}
          aria-disabled={busy}
          onClick={(event) => {
            // The end of a double click on what opened this is not a yes.
            if (busy || event.detail > 1) return
            onClose()
            onYes()
          }}
        >
          {yes}
        </button>
        <button
          type="button"
          className="btn"
          data-autofocus
          onClick={onClose}
        >
          Cancel
        </button>
      </div>
    </Layer>
  )
}
