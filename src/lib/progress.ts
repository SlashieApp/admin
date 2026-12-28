import type {
  AdminProgressPriority,
  AdminProgressQuery,
  AdminProgressStatus,
} from '@codegen/schema'

import { shortDay } from '@/lib/dossier'
import type { StateTone } from '@/lib/stateTone'

/**
 * How the work on Slashie is going (`/reports`). Reports that people send in
 * are something else: they are a tab of the Inbox (`lib/reports`).
 */
export const REPORTS_PATH = '/reports'

export type Progress = AdminProgressQuery['adminProgress']
export type ProgressReport = Progress['reports'][number]
export type ProgressItem = ProgressReport['now'][number]
type ProgressStatus = `${AdminProgressStatus}`

const STATUS: Record<ProgressStatus, { words: string; tone: StateTone }> = {
  ON_TRACK: { words: 'On track', tone: 'open' },
  AT_RISK: { words: 'At risk', tone: 'warn' },
  BLOCKED: { words: 'Blocked', tone: 'bad' },
  PAUSED: { words: 'Paused', tone: 'off' },
  DONE: { words: 'Done', tone: 'done' },
}

export function progressStatus(status: ProgressStatus | null | undefined) {
  return status ? STATUS[status] : { words: 'No status', tone: 'draft' as const }
}

const PRIORITY: Record<`${AdminProgressPriority}`, string> = {
  HIGH: 'High priority',
  MEDIUM: 'Medium priority',
  LOW: 'Low priority',
}

export function priorityWords(
  priority: `${AdminProgressPriority}` | null | undefined,
): string | null {
  return priority ? PRIORITY[priority] : null
}

/** What waits for someone comes first, in the words of the states. */
const COUNTED: readonly ProgressStatus[] = [
  'BLOCKED',
  'AT_RISK',
  'ON_TRACK',
  'PAUSED',
  'DONE',
]

/** "1 blocked, 1 at risk, 3 on track". */
export function progressSummary(
  reports: readonly { status?: ProgressStatus | null }[],
): string {
  return [...COUNTED, null]
    .map((status) => {
      const count = reports.filter((one) => (one.status ?? null) === status).length
      return count > 0
        ? `${count} ${progressStatus(status).words.toLowerCase()}`
        : null
    })
    .filter(Boolean)
    .join(', ')
}

/** "Updated 26 Dec by Wren". Empty when the page says neither. */
export function updatedWords(
  { lastUpdated, owner }: Pick<ProgressReport, 'lastUpdated' | 'owner'>,
  now?: number,
): string {
  const day = shortDay(lastUpdated, { now, timeZone: 'UTC' })
  if (!day) return owner ? `Owner: ${owner}` : ''
  return `Updated ${day}${owner ? ` by ${owner}` : ''}`
}

/** "4 of 6 done". Null for a page without boxes to tick. */
export function boxesWords({
  boxesDone,
  boxesTotal,
}: Pick<ProgressReport, 'boxesDone' | 'boxesTotal'>): string | null {
  return boxesTotal > 0 ? `${boxesDone} of ${boxesTotal} done` : null
}

/** Where the card of a part is on the page. */
export function progressId(path: string): string {
  return `progress-${path
    .split('/')
    .at(-1)!
    .replace(/\.md$/i, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')}`
}

/** The part of the work that a line of the analysis is about, if there is one. */
export function reportOf(
  domain: string | null | undefined,
  reports: readonly ProgressReport[],
): ProgressReport | null {
  if (!domain) return null
  const wanted = domain.trim().toLowerCase()
  return (
    reports.find((one) => one.domain?.trim().toLowerCase() === wanted) ?? null
  )
}
