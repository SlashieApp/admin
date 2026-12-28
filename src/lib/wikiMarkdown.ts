import { headingId } from '@/lib/wiki'

/**
 * What Obsidian writes and plain Markdown does not know: `[[links]]`,
 * `![[pictures]]`, `==marked words==` and callouts (`> [!note] Name`). It works
 * on the parts that the Markdown was read into and never on the text itself, so
 * what is in a block of code stays as it is.
 */

/** As much of a part of the Markdown (mdast) as is needed here. */
export type MarkdownNode = {
  type: string
  value?: string
  url?: string
  alt?: string | null
  depth?: number
  children?: MarkdownNode[]
  /** What it becomes on the page. */
  data?: { hName?: string; hProperties?: Record<string, unknown> }
}

export type WikiLinks = {
  /** Where a `[[link]]` goes: the page and the heading in it. Null for none. */
  linkTo: (page: string, heading: string) => string | null
  /** Where an ordinary link or a picture goes. Null for nowhere. */
  hrefTo: (url: string) => string | null
}

/** For `remarkPlugins`. */
export function remarkWiki(links: WikiLinks) {
  const used = new Map<string, number>()

  function read(node: MarkdownNode) {
    node.children = node.children?.flatMap((child) => replaced(child, links))
    for (const child of node.children ?? []) read(child)
    if (node.type === 'heading') asHeading(node, used)
    if (node.type === 'blockquote') asCallout(node)
  }
  return read
}

function replaced(node: MarkdownNode, links: WikiLinks): MarkdownNode[] {
  switch (node.type) {
    case 'text':
      return inlineParts(node.value ?? '', links)
    case 'link':
      return [linked(node, links.hrefTo(node.url ?? ''))]
    case 'image':
      return [picture(node.alt || lastPart(node.url ?? ''), links.hrefTo(node.url ?? ''))]
    // The only HTML that notes need. All the rest of it is left out.
    case 'html':
      return /^<br\s*\/?>$/i.test(node.value?.trim() ?? '') ? [{ type: 'break' }] : [node]
    default:
      return [node]
  }
}

const INLINE = /(!?)\[\[([^[\]\n]+)\]\]|==(?=\S)([^=\n]+?)(?<=\S)==/g

function inlineParts(value: string, links: WikiLinks): MarkdownNode[] {
  const parts: MarkdownNode[] = []
  let end = 0
  for (const match of value.matchAll(INLINE)) {
    if (match.index > end) parts.push(text(value.slice(end, match.index)))
    end = match.index + match[0].length
    const [, isEmbed, target, marked] = match
    parts.push(
      marked !== undefined
        ? { type: 'emphasis', children: [text(marked)], data: { hName: 'mark' } }
        : wikiLink(target!, isEmbed === '!', links),
    )
  }
  if (end < value.length) parts.push(text(value.slice(end)))
  return parts
}

/** `Page#Heading|words`. An embedded page is a link to it. */
function wikiLink(
  target: string,
  isEmbed: boolean,
  { linkTo, hrefTo }: WikiLinks,
): MarkdownNode {
  const bar = target.indexOf('|')
  const address = (bar < 0 ? target : target.slice(0, bar)).trim()
  const words = bar < 0 ? '' : target.slice(bar + 1).trim()
  const [page = '', ...headings] = address.split('#').map((part) => part.trim())
  const heading = headings.at(-1) ?? ''
  if (isEmbed && /\.(?!md$)[a-z0-9]+$/i.test(page)) {
    // After the bar is how wide a picture is: `![[map.png|400]]`.
    return picture(/^\d*(x\d+)?$/.test(words) ? page : words, hrefTo(`/${page}`))
  }
  return linked(
    {
      type: 'link',
      children: [text(words || [page, heading].filter(Boolean).join(' › '))],
    },
    linkTo(page, heading),
  )
}

/** A link that leads nowhere is only its words, and says so to the styles. */
function linked(node: MarkdownNode, url: string | null): MarkdownNode {
  if (url) return { ...node, type: 'link', url }
  return {
    type: 'emphasis',
    children: node.children,
    data: {
      hName: 'span',
      hProperties: { className: ['doc-missing'], title: 'There is no such page' },
    },
  }
}

/**
 * Pictures are in a private repository, so the browser cannot load them, and one
 * from somewhere else would tell that place who reads the page. Each is its name,
 * with a link.
 */
function picture(name: string, url: string | null): MarkdownNode {
  const words = [text(`Picture: ${name}`)]
  return url
    ? { type: 'link', url, children: words }
    : { type: 'emphasis', children: words, data: { hName: 'span' } }
}

/** The page has a name over it already, so each heading is one step lower. */
function asHeading(node: MarkdownNode, used: Map<string, number>) {
  const own = headingId(wordsIn(node))
  const count = used.get(own) ?? 0
  used.set(own, count + 1)
  node.depth = Math.min(6, (node.depth ?? 1) + 1)
  node.data = {
    ...node.data,
    hProperties: { id: count > 0 ? `${own}-${count}` : own },
  }
}

const TONES: Record<string, 'ok' | 'warn' | 'bad'> = {
  tip: 'ok',
  hint: 'ok',
  important: 'ok',
  success: 'ok',
  check: 'ok',
  done: 'ok',
  warning: 'warn',
  caution: 'warn',
  attention: 'warn',
  question: 'warn',
  help: 'warn',
  faq: 'warn',
  todo: 'warn',
  danger: 'bad',
  error: 'bad',
  bug: 'bad',
  failure: 'bad',
  fail: 'bad',
  missing: 'bad',
}

/** `> [!warning]- Name`: with `-` it is folded, and with `+` it can be. */
const CALLOUT = /^\[!([\w-]+)\]([+-]?)[ \t]*/

function asCallout(node: MarkdownNode) {
  const [first, ...rest] = node.children ?? []
  const start = first?.type === 'paragraph' ? first.children?.[0] : undefined
  const match = start?.type === 'text' ? CALLOUT.exec(start.value ?? '') : null
  if (!first?.children || !start || !match) return
  const kind = match[1]!.toLowerCase()
  const fold = match[2]
  start.value = start.value!.slice(match[0].length)

  const { line, below } = firstLine(first.children)
  const name = line.some((part) => wordsIn(part).trim())
    ? line
    : [text(kind.charAt(0).toUpperCase() + kind.slice(1))]
  const hProperties = { className: ['callout', `is-${TONES[kind] ?? 'info'}`] }
  node.data = fold
    ? { hName: 'details', hProperties: { ...hProperties, open: fold === '+' } }
    : { hName: 'div', hProperties }
  node.children = [
    {
      type: 'paragraph',
      children: name,
      data: { hName: fold ? 'summary' : 'p', hProperties: { className: ['callout-name'] } },
    },
    ...(below.length > 0 ? [{ type: 'paragraph', children: below }] : []),
    ...rest,
  ]
}

/** The rest of the line that names a callout, and what comes under it. */
function firstLine(parts: readonly MarkdownNode[]) {
  const at = parts.findIndex(
    (part) => part.type === 'break' || (part.type === 'text' && part.value?.includes('\n')),
  )
  const part = parts[at]
  if (!part) return { line: [...parts], below: [] }
  const [before = '', ...after] = part.type === 'text' ? part.value!.split('\n') : []
  const left = after.join('\n')
  return {
    line: [...parts.slice(0, at), ...(before ? [text(before)] : [])],
    below: [...(left ? [text(left)] : []), ...parts.slice(at + 1)],
  }
}

function text(value: string): MarkdownNode {
  return { type: 'text', value }
}

function wordsIn(node: MarkdownNode): string {
  return node.value ?? (node.children ?? []).map(wordsIn).join('')
}

function lastPart(url: string): string {
  return url.split('/').at(-1) || url
}
