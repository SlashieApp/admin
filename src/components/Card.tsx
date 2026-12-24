import type { LucideIcon } from 'lucide-react'
import { useId, type ReactNode, type Ref } from 'react'

/** A part of a page: its name, what is said beside that, and what is in it. */
export function Card({
  title,
  icon: Icon,
  after,
  beside,
  tone,
  place,
  children,
}: {
  title: string
  icon?: LucideIcon
  /** Right after the name: how many there are, or what kind it is. */
  after?: ReactNode
  /** At the end of the line: a state, or how long something waits. */
  beside?: ReactNode
  /** Amber: it waits for us. */
  tone?: 'warn'
  /** For a page that some links open at this card. It can take the focus then. */
  place?: Ref<HTMLElement>
  children: ReactNode
}) {
  const id = useId()
  return (
    <section
      ref={place}
      tabIndex={place ? -1 : undefined}
      className={tone ? `card is-${tone}` : 'card'}
      aria-labelledby={id}
    >
      <div className="card-head">
        {Icon ? <Icon size={18} aria-hidden /> : null}
        <h2 id={id}>{title}</h2>
        {after ? <span className="card-after">{after}</span> : null}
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

/** The six facts to know first, side by side under the name of the page. */
export function Strip({ facts }: { facts: readonly Fact[] }) {
  return <FactList className="strip" facts={facts} />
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
      {facts.map((fact, index) =>
        fact ? (
          // Two can have the same name, such as each time a booking was moved.
          <div key={index}>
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
