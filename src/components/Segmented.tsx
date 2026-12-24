'use client'

import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

/** How many there are behind a choice. Null: not known yet, or not known at all. */
export type TabCount = number | 'failed' | null

/** That number, after the words of its choice. */
export function Count({
  count,
  hasMore = false,
}: {
  count: TabCount
  /** There are more than were read. */
  hasMore?: boolean
}) {
  if (count === null) return null
  const failed = count === 'failed'
  const number = failed ? '' : count.toLocaleString('en-GB')
  return (
    <>
      <span className="tab-count" aria-hidden>
        {failed ? '?' : hasMore ? `${number}+` : number}
      </span>
      <span className="visually-hidden">
        , {failed ? 'not loaded' : hasMore ? `${number} or more` : number}
      </span>
    </>
  )
}

/** One of a few, side by side. The styles hide the words where only an icon fits. */
export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
  className,
}: {
  /** What is chosen here, for a screen reader. */
  label: string
  value: T
  options: readonly {
    value: T
    label: string
    icon?: LucideIcon
    /** How many there are, after the words. */
    count?: ReactNode
  }[]
  onChange: (value: T) => void
  className?: string
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className={className ? `tabs ${className}` : 'tabs'}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className="tab"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
        >
          {option.icon ? <option.icon size={16} aria-hidden /> : null}
          <span className="tab-label">{option.label}</span>
          {option.count}
        </button>
      ))}
    </div>
  )
}
