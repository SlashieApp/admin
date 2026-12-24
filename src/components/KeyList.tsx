'use client'

import { KeyRound } from 'lucide-react'
import type { ReactNode } from 'react'

import { EmailText } from '@/components/EmailText'
import { Bones } from '@/components/InboxList'
import { LoadError } from '@/components/LoadError'
import { Rows } from '@/components/RowCard'

/** The keys of one kind, in a card. `children` draws one of them (`KeyRow`). */
export function KeyList<T extends { id: string }>({
  label,
  keys,
  error,
  busy,
  onRetry,
  none,
  note,
  children,
}: {
  /** What they are, for a screen reader. */
  label: string
  /** Null until they have been read. */
  keys: readonly T[] | null
  /** Why they could not be read. The ones from before can still be there. */
  error: string | null
  /** They are being read again after that. */
  busy?: boolean
  onRetry: () => void
  /** Said when there are none. */
  none: string
  /** Said under them. */
  note?: string
  children: (key: T) => ReactNode
}) {
  return (
    <div className="card">
      <p className="visually-hidden" role="status">
        {keys || error ? '' : 'Loading the keys…'}
      </p>
      {error ? (
        <LoadError busy={busy} onRetry={onRetry}>
          The list of keys could not be loaded. {error}
        </LoadError>
      ) : null}
      {keys ? (
        <Rows
          label={label}
          rows={keys}
          none={
            <div className="list-empty">
              <KeyRound size={24} aria-hidden />
              <p>{none}</p>
            </div>
          }
          note={note}
          className="key-list"
        >
          {children}
        </Rows>
      ) : error ? null : (
        <Bones count={4} />
      )}
    </div>
  )
}

/** One key: its name and how it ends, and what happened to it. */
export function KeyRow({
  name,
  last4,
  mark,
  isOff = false,
  added,
  used,
  children,
}: {
  name: string
  last4: string
  /** After that: a pill. */
  mark?: ReactNode
  /** It no longer works. */
  isOff?: boolean
  /** When it came, and by whom. */
  added: string
  used: string
  /** What can be done with it. */
  children?: ReactNode
}) {
  return (
    <>
      <div className={isOff ? 'key-what is-off' : 'key-what'}>
        <p>
          <strong>{name}</strong> <span className="mono">…{last4}</span> {mark}
        </p>
        <p>
          <EmailText email={added} />
        </p>
      </div>
      <p className="key-used">
        <EmailText email={used} />
      </p>
      <div className="key-act">{children}</div>
    </>
  )
}
