import {
  besidePath,
  findPage,
  headingId,
  wikiPath,
  type WikiRepo,
} from '@/lib/wiki'
import type { WikiLinks } from '@/lib/wikiMarkdown'

/**
 * Where the links on a page of the wiki go: to another page here, or for a
 * picture or another file to GitHub, which asks who is looking.
 */
export function wikiLinks({
  repo,
  path,
  paths,
  url,
}: {
  repo: WikiRepo
  /** Of the page itself. */
  path: string
  /** Every page there is. */
  paths: readonly string[]
  /** The page on GitHub. */
  url: string
}): WikiLinks {
  /** The start of the address of any file, from that of this one. */
  const files = url.endsWith(encoded(path)) ? url.slice(0, -encoded(path).length) : null

  return {
    linkTo(page, heading) {
      if (!page) return heading ? `#${headingId(heading)}` : null
      const found = findPage(paths, page, path)
      return found ? wikiPath({ repo, path: found }, heading) : null
    },
    hrefTo(href) {
      if (/^(https?:\/\/|mailto:)/i.test(href)) return href
      if (href.startsWith('#')) return href
      // Any other kind of address, such as one that runs code.
      if (/^[a-z][a-z0-9+.-]*:/i.test(href) || href.startsWith('//')) return null
      const [file = '', heading] = decoded(href).split('#')
      const target = besidePath(path, file)
      if (!target) return null
      if (paths.includes(target)) return wikiPath({ repo, path: target }, heading)
      return files ? files + encoded(target) : null
    },
  }
}

function encoded(path: string): string {
  return path.split('/').map(encodeURIComponent).join('/')
}

function decoded(href: string): string {
  try {
    return decodeURIComponent(href)
  } catch {
    return href
  }
}
