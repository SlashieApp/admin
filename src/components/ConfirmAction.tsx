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
  const id = useId()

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
      <Layer
        open={open}
        onClose={() => setOpen(false)}
        kind="question"
        role="alertdialog"
        labelledBy={`${id}-about`}
        describedBy={`${id}-text`}
      >
        <h2 id={`${id}-about`}>{about ?? label}</h2>
        <p id={`${id}-text`}>{confirmText}</p>
        <div className="layer-actions">
          <button
            type="button"
            className={danger ? 'btn btn-danger-yes' : 'btn btn-primary'}
            aria-disabled={busy}
            onClick={(event) => {
              // The end of a double click on what opened this is not a yes.
              if (busy || event.detail > 1) return
              setOpen(false)
              onConfirm()
            }}
          >
            {confirmLabel ?? label}
          </button>
          <button
            type="button"
            className="btn"
            data-autofocus
            onClick={() => setOpen(false)}
          >
            Cancel
          </button>
        </div>
      </Layer>
    </>
  )
}
