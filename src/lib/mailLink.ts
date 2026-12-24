/** A link that starts a call. It takes the digits only, and a + before them. */
export function phoneLink(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, '')}`
}

/**
 * A link that opens the email app, with a draft in it or without. The address
 * is what someone typed, so nothing in it may be read as another part.
 */
export function mailLink(
  to: string,
  draft?: { subject: string; body: string },
): string {
  const address = `mailto:${encodeURIComponent(to).replace('%40', '@')}`
  if (!draft) return address
  const params = new URLSearchParams(draft).toString()
  return `${address}?${params.replace(/\+/g, '%20')}`
}
