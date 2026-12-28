import type { AdminWikiRepo } from '@codegen/schema'

/** Slashie's own notes, read from GitHub by the API. Nothing here changes one. */
export const WIKI_PATH = '/wiki'

/** The notes of the team, or those about marketing. */
export type WikiRepo = `${AdminWikiRepo}`

/** What the wiki shows. All of it is in the address, so a link can show it. */
export type WikiView = {
  repo: WikiRepo
  /** The open page, by its path in the repository. */
  path: string
  /** The same by its name alone, from a `[[link]]` somewhere else. */
  page: string
  q: string
}

type Params = Pick<URLSearchParams, 'get'>

export function parseWikiView(params: Params): WikiView {
  return {
    repo: params.get('repo') === 'marketing' ? 'MARKETING' : 'WIKI',
    path: params.get('path')?.trim() ?? '',
    page: params.get('page')?.trim() ?? '',
    q: params.get('q')?.trim() ?? '',
  }
}

export function wikiPath(view: Partial<WikiView> = {}, heading?: string): string {
  const params = new URLSearchParams()
  if (view.repo === 'MARKETING') params.set('repo', 'marketing')
  if (view.path) params.set('path', view.path)
  else if (view.page) params.set('page', view.page)
  if (view.q) params.set('q', view.q)
  const query = params.toString()
  const hash = heading ? `#${headingId(heading)}` : ''
  return `${WIKI_PATH}${query ? `?${query}` : ''}${hash}`
}

/** `Business-Decision-Log.md` as "Business Decision Log". Dates keep their lines. */
export function wikiName(path: string): string {
  const name = path.split('/').at(-1)!.replace(/\.md$/i, '')
  return name.replace(/(?<!\d)-|-(?!\d)/g, ' ')
}

/** The folders a page is in, for people: "02 Engineering / api". */
export function folderWords(path: string): string {
  return path.split('/').slice(0, -1).map(wikiName).join(' / ')
}

/** The last part of a heading's own address, as GitHub writes it. */
export function headingId(heading: string): string {
  return heading
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .replace(/\s/g, '-')
}

export type WikiFolder = {
  name: string
  path: string
  folders: WikiFolder[]
  /** Paths of the pages in it. */
  files: string[]
}

/** The files as folders in folders, each in the order of its name. */
export function wikiTree(paths: readonly string[]): WikiFolder {
  const root: WikiFolder = { name: '', path: '', folders: [], files: [] }
  for (const path of paths) {
    let at = root
    for (const name of path.split('/').slice(0, -1)) {
      const inside = at.path ? `${at.path}/${name}` : name
      let next = at.folders.find((one) => one.path === inside)
      if (!next) {
        next = { name, path: inside, folders: [], files: [] }
        at.folders.push(next)
      }
      at = next
    }
    at.files.push(path)
  }
  return inOrder(root)
}

function inOrder(folder: WikiFolder): WikiFolder {
  const byName = (a: string, b: string) => a.localeCompare(b, 'en', { numeric: true })
  return {
    ...folder,
    folders: folder.folders
      .map(inOrder)
      .sort((a, b) => byName(a.name, b.name)),
    files: [...folder.files].sort(byName),
  }
}

/** `a/b/c.md` lies in `a` and `a/b`. */
export function foldersOf(path: string): string[] {
  const parts = path.split('/').slice(0, -1)
  return parts.map((_, index) => parts.slice(0, index + 1).join('/'))
}

/** The page to begin with, when none is asked for. */
export function startPage(paths: readonly string[]): string | null {
  for (const name of ['home.md', 'readme.md', 'index.md']) {
    const found = paths.find((path) => path.toLowerCase() === name)
    if (found) return found
  }
  return paths[0] ?? null
}

/**
 * The page a `[[link]]` means, as Obsidian finds it: by its path, or by its name
 * alone wherever it is. Of two with the same name the one beside the open page
 * wins, and else the one that is least deep. Null when there is none.
 */
export function findPage(
  paths: readonly string[],
  target: string,
  from = '',
): string | null {
  const wanted = target.trim().replace(/^\/+/, '').replace(/\.md$/i, '').toLowerCase()
  if (!wanted) return null
  const beside = from.split('/').slice(0, -1).join('/')
  const found = paths.filter((path) => {
    const own = path.replace(/\.md$/i, '').toLowerCase()
    return own === wanted || own.endsWith(`/${wanted}`)
  })
  return (
    found.find((path) => path.split('/').slice(0, -1).join('/') === beside) ??
    found.sort((a, b) => a.split('/').length - b.split('/').length)[0] ??
    null
  )
}

/** `../api/Notes.md` in `a/b.md` is `api/Notes.md`. Null when it leaves the repository. */
export function besidePath(from: string, relative: string): string | null {
  const parts = relative.startsWith('/') ? [] : from.split('/').slice(0, -1)
  for (const part of relative.split('/')) {
    if (part === '' || part === '.') continue
    if (part !== '..') parts.push(part)
    else if (parts.pop() === undefined) return null
  }
  return parts.join('/') || null
}

/** Without a first heading that only repeats the name over the page. */
export function withoutTitle(body: string, title: string): string {
  const [, heading, rest] = /^\s*#[ \t]+(.+?)[ \t]*#*[ \t]*(?:\r?\n([\s\S]*))?$/.exec(body) ?? []
  return heading?.trim() === title.trim() ? (rest ?? '') : body
}

/** `last_updated` as "Last updated". */
export function propertyName(name: string): string {
  const words = name.replace(/[_-]+/g, ' ').trim()
  return words.charAt(0).toUpperCase() + words.slice(1)
}

/** Text in parts, so that the words someone looked for can be marked. */
export function markedParts(
  text: string,
  query: string,
): { text: string; isFound: boolean }[] {
  const words = query.split(/\s+/).filter(Boolean)
  if (words.length === 0) return [{ text, isFound: false }]
  const any = words
    .sort((a, b) => b.length - a.length)
    .map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('|')
  // With one group in it, `split` puts what was found at every second place.
  return text
    .split(new RegExp(`(${any})`, 'gi'))
    .map((part, index) => ({ text: part, isFound: index % 2 === 1 }))
    .filter((part) => part.text !== '')
}
