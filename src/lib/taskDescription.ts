/**
 * A task's description as the API stores it: text, or text with the few tags the
 * website's editor writes (`p br b strong i em u ul ol li div`). This panel shows
 * and edits the words. It never puts a description on the page as HTML.
 */

const TAG = /<(\/?)([a-z][a-z0-9]*)\b[^>]*>/gi

/** Tags that start and end on a line of their own. */
const BLOCKS = new Set(['p', 'div', 'ul', 'ol', 'li'])

/** What plain text cannot hold. */
const FORMATTING = /<(b|strong|i|em|u|ul|ol)\b/i

const CHARACTERS: Record<string, string> = {
  nbsp: ' ',
  lt: '<',
  gt: '>',
  quot: '"',
  '#39': "'",
  amp: '&',
}

/** The words, one paragraph or list point to a line. */
export function taskDescriptionText(stored: string | null | undefined): string {
  const source = stored ?? ''
  let text = ''
  let at = 0
  /** The open lists, inner last: 0 has points, any other is the next number. */
  const lists: number[] = []

  for (const tag of source.matchAll(TAG)) {
    text += source.slice(at, tag.index)
    at = tag.index + tag[0].length
    const name = tag[2]!.toLowerCase()
    const opens = tag[1] === ''

    if (name === 'br') text += '\n'
    if (BLOCKS.has(name) && text && !text.endsWith('\n')) text += '\n'
    if (name === 'ul' || name === 'ol') {
      if (opens) lists.push(name === 'ol' ? 1 : 0)
      else lists.pop()
    }
    if (name === 'li' && opens) {
      const number = lists.at(-1) ?? 0
      text += number ? `${number}. ` : '• '
      if (number) lists[lists.length - 1] = number + 1
    }
  }
  text += source.slice(at)

  return text
    .replace(/&(nbsp|lt|gt|quot|#39|amp);/gi, (_, name: string) => CHARACTERS[name.toLowerCase()]!)
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

/** Bold, italic, underline or a list: gone once someone edits the words here. */
export function hasFormatting(stored: string | null | undefined): boolean {
  return FORMATTING.test(stored ?? '')
}

/** Words typed here, as the API stores them, so `<` stays a character. */
export function taskDescriptionToStore(text: string): string {
  return text
    .trim()
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}
