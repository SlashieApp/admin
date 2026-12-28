import { WIKI_PATH } from '@/lib/wiki'

export const AGENT_PATH = '/ai'

/** AI keys: the ones for assistants outside this panel. */
export const AI_KEYS_PATH = '/ai-keys'

/** Its other tab: the ones that Ask AI runs on. */
export const PROVIDER_KEYS_PATH = '/ai/keys'

/**
 * What goes along with the admin's message, for the model only: the day in the
 * UK, and what they have open (`openNow`), so "this worker" means something.
 */
export function chatContext(open: string | null, now: Date): string {
  // Without the comma British dates put after the weekday in some places.
  const today = new Intl.DateTimeFormat('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Europe/London',
  })
    .format(now)
    .replace(',', '')
  const page = open ? ` The admin has ${open} open in the panel.` : ''
  return `Today is ${today}.${page}`
}

/** The open page. Of the wiki, which has one address, also which page of it. */
export function openAddress({
  pathname,
  search,
}: Pick<Location, 'pathname' | 'search'>): string {
  return pathname === WIKI_PATH ? pathname + search : pathname
}
