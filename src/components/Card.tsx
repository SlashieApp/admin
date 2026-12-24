import type { LucideIcon } from 'lucide-react'
import { useId, type ReactNode } from 'react'

/** A part of a page: its name, what is said beside that, and what is in it. */
export function Card({
  title,
  icon: Icon,
  beside,
  tone,
  children,
}: {
  title: string
  icon?: LucideIcon
  /** At the end of the line: a state, or how long something waits. */
  beside?: ReactNode
  /** Amber: it waits for us. */
  tone?: 'warn'
  children: ReactNode
}) {
  const id = useId()
  return (
    <section
      className={tone ? `card is-${tone}` : 'card'}
      aria-labelledby={id}
    >
      <div className="card-head">
        {Icon ? <Icon size={18} aria-hidden /> : null}
        <h2 id={id}>{title}</h2>
        {beside ? <span className="card-beside">{beside}</span> : null}
      </div>
      {children}
    </section>
  )
}

/** A fact and its name. Null is left out. */
export type Fact = readonly [label: string, value: ReactNode] | null

/** Facts in a card, one to a line: the name on the left, and what it says. */
export function Lines({ facts }: { facts: readonly Fact[] }) {
  return <FactList className="lines" facts={facts} />
}

/** Facts in as many columns as fit. */
export function Facts({ facts }: { facts: readonly Fact[] }) {
  return <FactList className="facts" facts={facts} />
}

function FactList({
  className,
  facts,
}: {
  className: string
  facts: readonly Fact[]
}) {
  return (
    <dl className={className}>
      {facts.map((fact) =>
        fact ? (
          <div key={fact[0]}>
            <dt>{fact[0]}</dt>
            <dd>{fact[1]}</dd>
          </div>
        ) : null,
      )}
    </dl>
  )
}

/** What has to be known before anything else on the page. */
export function PageNote({
  tone,
  icon: Icon,
  title,
  children,
}: {
  tone: 'danger' | 'warn'
  icon: LucideIcon
  title: string
  children: ReactNode
}) {
  return (
    <div className={`page-note is-${tone}`}>
      <Icon size={20} aria-hidden />
      <div>
        <strong>{title}</strong>
        <p>{children}</p>
      </div>
    </div>
  )
}
