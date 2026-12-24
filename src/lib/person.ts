import { displayName, inWords, type Named } from '@/lib/dossier'
import type { StateTone } from '@/lib/stateTone'

/** What a person's page lists, one tab each. Only a worker has quotes and reviews. */
const TABS = [
  { value: 'tasks', label: 'Tasks', isWork: false },
  { value: 'quotes', label: 'Quotes', isWork: true },
  { value: 'reviews', label: 'Reviews', isWork: true },
  { value: 'reports', label: 'Reports', isWork: false },
  { value: 'activity', label: 'Activity', isWork: false },
] as const

export type PersonTab = (typeof TABS)[number]['value']

export function personTabs(
  isWorker: boolean,
): { value: PersonTab; label: string }[] {
  return TABS.filter((tab) => isWorker || !tab.isWork).map(
    ({ value, label }) => ({ value, label }),
  )
}

/** The tab an address asks for. The first one, when this person has no such tab. */
export function parsePersonTab(
  value: string | null | undefined,
  isWorker: boolean,
): PersonTab {
  const tab = personTabs(isWorker).find((one) => one.value === value)
  return tab?.value ?? 'tasks'
}

export function personPath(id: string, tab: PersonTab = 'tasks'): string {
  return tab === 'tasks' ? `/users/${id}` : `/users/${id}?tab=${tab}`
}

/** What to call someone in a sentence: "Robin". All of it when it is no name. */
export function firstName(person: Named): string {
  const name = displayName(person)
  return person.profile?.name?.trim() ? name.split(/\s+/)[0] : name
}

/** "4.8 from 12 reviews". */
export function ratingWords(
  rating: { average?: number | null; count: number } | null | undefined,
): string {
  if (!rating?.count || rating.average == null) return 'No reviews yet'
  const average = rating.average.toLocaleString('en-GB', {
    maximumFractionDigits: 1,
  })
  return `${average} from ${rating.count.toLocaleString('en-GB')} ${rating.count === 1 ? 'review' : 'reviews'}`
}

/** Who wrote a review, as the website shows it: "Alex C". No surname is sent. */
export function reviewAuthor(review: {
  authorFirstName?: string | null
  authorLastInitial?: string | null
}): string {
  const words = [review.authorFirstName, review.authorLastInitial]
  return words.filter(Boolean).join(' ') || 'No name'
}

const QUOTE_STATES: Record<string, { words: string; tone: StateTone }> = {
  PENDING: { words: 'Waiting', tone: 'open' },
  ACCEPTED: { words: 'Accepted', tone: 'done' },
  WITHDRAWN: { words: 'Withdrawn', tone: 'plain' },
  EXPIRED: { words: 'Expired', tone: 'plain' },
  CLOSED: { words: 'Closed', tone: 'plain' },
}

/** Where a quote stands. Waiting: it is up to the person who posted the task. */
export function quoteState(
  status: string,
  taskStatus: string,
): { words: string; tone: StateTone } {
  // The API leaves it PENDING when someone else was booked, or the task was
  // cancelled (BE-113). Nobody is waiting for an answer then.
  const isOver = status === 'PENDING' && taskStatus !== 'OPEN'
  return (
    QUOTE_STATES[isOver ? 'CLOSED' : status] ?? {
      words: inWords(status),
      tone: 'plain',
    }
  )
}
