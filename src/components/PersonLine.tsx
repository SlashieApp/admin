import Link from 'next/link'
import type { ReactNode } from 'react'

import { initials } from '@/lib/initials'
import { personPath } from '@/lib/person'
import { ACCOUNT_DISABLED_LABEL } from '@/lib/suspension'

/** Someone in a card: who they are, and what counts about them at the end. */
export function PersonLine({
  id,
  name,
  isDisabled = false,
  under,
  end,
}: {
  id: string
  name: string
  isDisabled?: boolean
  /** Quieter, under the name. */
  under: ReactNode
  end: ReactNode
}) {
  return (
    <div className="person-line">
      <span className="avatar" aria-hidden>
        {initials(name)}
      </span>
      <div>
        <p className="said-who">
          <Link href={personPath(id)} className="inline-link">
            {name}
          </Link>
          {isDisabled ? (
            <span className="pill pill-bad">{ACCOUNT_DISABLED_LABEL}</span>
          ) : null}
        </p>
        <p className="meta">{under}</p>
      </div>
      <div className="person-end">{end}</div>
    </div>
  )
}
