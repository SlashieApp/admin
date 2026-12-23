const DEFAULT_PUBLIC_APP_URL = 'https://slashie.app'

const LIVE_APP_ORIGINS = [DEFAULT_PUBLIC_APP_URL, 'https://www.slashie.app']

export function publicAppOrigin(): string {
  const raw = process.env.NEXT_PUBLIC_APP_URL?.trim()
  return (raw && raw.length > 0 ? raw : DEFAULT_PUBLIC_APP_URL).replace(
    /\/$/,
    '',
  )
}

/** Live marketplace task page. Public web uses `/tasks/[slug]` with the task id. */
export function publicTaskUrl(taskId: string): string {
  return `${publicAppOrigin()}/tasks/${encodeURIComponent(taskId)}`
}

/**
 * An address as a page of the public web app, or null when it is anything
 * else. A feedback message brings its own address with it, and only a page of
 * Slashie becomes a link.
 */
export function publicPageUrl(value: string): string | null {
  let url: URL
  try {
    url = new URL(value)
  } catch {
    return null
  }
  if (url.username || url.password) return null
  const own = [...LIVE_APP_ORIGINS, publicAppOrigin()]
  return own.includes(url.origin) ? url.href : null
}
