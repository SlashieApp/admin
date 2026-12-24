export const AGENT_PATH = '/ai'

/** AI keys: the ones for assistants outside this panel. */
export const AI_KEYS_PATH = '/ai-keys'

/** Its other tab: the ones that Ask AI runs on. */
export const PROVIDER_KEYS_PATH = '/ai/keys'

/**
 * What goes along with the admin's message, for the model only: the day in the
 * UK, and the page they have open, so "this worker" means something.
 */
export function chatContext(pathname: string, now: Date): string {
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
  const page =
    pathname === AGENT_PATH
      ? ''
      : ` The admin has ${pathname} open in the panel.`
  return `Today is ${today}.${page}`
}
