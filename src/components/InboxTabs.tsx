'use client'

import { ChevronDown } from 'lucide-react'
import { useRef, useState } from 'react'

import { ChoiceMenu, type ChoiceGroup } from '@/components/ChoiceMenu'
import { Layer } from '@/components/Layer'
import { Segmented } from '@/components/Segmented'
import {
  categoryLabel,
  FEEDBACK_CATEGORIES,
  feedbackStatusLabel,
  parseFeedbackCategory,
} from '@/lib/feedback'
import {
  type InboxShow,
  type InboxTab,
  type InboxView,
} from '@/lib/inboxAddress'
import { INBOX_KINDS } from '@/lib/inboxKinds'
import {
  parseReportTargetType,
  REPORT_TARGET_TYPES,
  reportStatusLabel,
  reportTypeLabel,
} from '@/lib/reports'

const TABS: { value: InboxTab; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'reports', label: INBOX_KINDS.reports.many },
  { value: 'checks', label: INBOX_KINDS.checks.many },
  { value: 'feedback', label: INBOX_KINDS.feedback.many },
]

const SHOWS: { value: InboxShow; label: string }[] = [
  { value: 'waiting', label: 'Waiting' },
  { value: 'reviewed', label: 'Reviewed' },
  { value: 'settled', label: 'Settled' },
]

/** How many there are in a tab. Null: not known yet, or not known at all. */
export type TabCount = number | 'failed' | null

/** The three kinds of work, and all of them, each with how many there are. */
export function InboxTabs({
  tab,
  countOf,
  onTab,
}: {
  tab: InboxTab
  countOf: (tab: InboxTab) => TabCount
  onTab: (tab: InboxTab) => void
}) {
  return (
    <Segmented
      label="Kind of work"
      value={tab}
      options={TABS.map((option) => ({
        ...option,
        count: <Count count={countOf(option.value)} />,
      }))}
      onChange={onTab}
      className="is-full"
    />
  )
}

function Count({ count }: { count: TabCount }) {
  if (count === null) return null
  const failed = count === 'failed'
  return (
    <>
      <span className="tab-count" aria-hidden>
        {failed ? '?' : count.toLocaleString('en-GB')}
      </span>
      <span className="visually-hidden">
        , {failed ? 'not loaded' : count.toLocaleString('en-GB')}
      </span>
    </>
  )
}

const ANY = { value: '', label: 'Any' }

/**
 * What the list shows: what waits, what someone has seen, or what is settled.
 * It also has the filter of the open tab.
 */
export function InboxShowButton({
  view,
  countOf,
  onView,
  letterKeys,
  onLetterKeys,
  onPhone,
}: {
  view: InboxView
  countOf: (show: InboxShow) => number | undefined
  onView: (next: Partial<InboxView>) => void
  /** Null where nobody has a keyboard. */
  letterKeys: boolean | null
  onLetterKeys: (on: boolean) => void
  /** In the head of the page on a phone, and beside the tabs elsewhere. */
  onPhone: boolean
}) {
  const [open, setOpen] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  const { tab, show, about, category } = view

  function choose(next: Partial<InboxView>) {
    setOpen(false)
    onView(next)
  }

  const groups: ChoiceGroup[] = [
    {
      label: 'Show',
      value: show,
      // A check waits or is done. Nobody marks one as seen.
      options: SHOWS.filter(
        ({ value }) => tab !== 'checks' || value !== 'reviewed',
      ).map((option) => ({ ...option, count: countOf(option.value) })),
      onChoose: (value) => {
        const next = SHOWS.find((option) => option.value === value)
        choose({ show: next?.value, status: null })
      },
    },
  ]
  if (tab === 'reports') {
    groups.push({
      label: 'About',
      value: about ?? '',
      options: [
        ANY,
        ...REPORT_TARGET_TYPES.map((value) => ({
          value,
          label: reportTypeLabel(value),
        })),
      ],
      onChoose: (value) => choose({ about: parseReportTargetType(value) }),
    })
  }
  if (tab === 'feedback') {
    groups.push({
      label: 'Category',
      value: category ?? '',
      options: [
        ANY,
        ...FEEDBACK_CATEGORIES.map((value) => ({
          value,
          label: categoryLabel(value),
        })),
      ],
      onChoose: (value) => choose({ category: parseFeedbackCategory(value) }),
    })
  }
  if (letterKeys !== null) {
    groups.push({
      label: 'Letter keys',
      value: letterKeys ? 'on' : 'off',
      options: [
        { value: 'on', label: 'On' },
        { value: 'off', label: 'Off' },
      ],
      onChoose: (value) => {
        setOpen(false)
        onLetterKeys(value === 'on')
      },
    })
  }

  const isOn = show !== 'waiting' || about !== null || category !== null
  return (
    <>
      <button
        ref={button}
        type="button"
        className={`chip ${onPhone ? 'on-phone' : 'not-on-phone'}${isOn ? ' is-on' : ''}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        <span className="chip-words">
          <span className={onPhone ? 'visually-hidden' : undefined}>Show: </span>
          {shownWords(view)}
        </span>
        <ChevronDown size={15} aria-hidden />
      </button>
      <Layer
        open={open}
        onClose={() => setOpen(false)}
        kind="menu"
        label="Show"
        from={button}
      >
        <ChoiceMenu label="Show" groups={groups} />
      </Layer>
    </>
  )
}

/** "Waiting", "Settled · Bug". An old link can ask for one way of settling. */
function shownWords({ tab, show, status, about, category }: InboxView): string {
  const settledBy =
    status === null
      ? null
      : tab === 'reports' && status !== 'REPLIED'
        ? reportStatusLabel(status)
        : status !== 'ACTIONED' && feedbackStatusLabel(status)
  return [
    settledBy || SHOWS.find(({ value }) => value === show)?.label,
    about && reportTypeLabel(about),
    category && categoryLabel(category),
  ]
    .filter(Boolean)
    .join(' · ')
}
