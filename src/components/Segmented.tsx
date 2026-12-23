'use client'

import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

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
