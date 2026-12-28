import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { describe, expect, it } from 'vitest'

import { remarkWiki, type WikiLinks } from './wikiMarkdown'

const LINKS: WikiLinks = {
  linkTo: (page, heading) =>
    page === 'Nowhere' ? null : `/wiki?page=${page}${heading ? `#${heading}` : ''}`,
  hrefTo: (url) => (url.startsWith('javascript:') ? null : url),
}

/** The page as the browser gets it. */
function page(markdown: string): string {
  return renderToStaticMarkup(
    createElement(
      Markdown,
      { remarkPlugins: [remarkGfm, [remarkWiki, LINKS]], skipHtml: true },
      markdown,
    ),
  )
}

describe('links in the wiki', () => {
  it.each([
    ['[[Quotes]]', '<a href="/wiki?page=Quotes">Quotes</a>'],
    ['[[Quotes|how a quote works]]', '<a href="/wiki?page=Quotes">how a quote works</a>'],
    ['[[Quotes#Fees]]', '<a href="/wiki?page=Quotes#Fees">Quotes › Fees</a>'],
    ['[[#Fees]]', '<a href="/wiki?page=#Fees">Fees</a>'],
    ['[out](https://example.com)', '<a href="https://example.com">out</a>'],
  ])('%s', (markdown, html) => {
    expect(page(markdown)).toBe(`<p>${html}</p>`)
  })

  it('keeps the words of a link that leads nowhere', () => {
    expect(page('See [[Nowhere]].')).toBe(
      '<p>See <span class="doc-missing" title="There is no such page">Nowhere</span>.</p>',
    )
    expect(page('[press](javascript:alert)')).not.toContain('href')
  })

  it('reads links in a table, where the bar is written with a stroke', () => {
    expect(page('| A |\n| - |\n| [[Quotes\\|fees]] |')).toContain(
      '<td><a href="/wiki?page=Quotes">fees</a></td>',
    )
  })

  it('leaves code as it is', () => {
    expect(page('`[[Quotes]] ==x==`')).toBe('<p><code>[[Quotes]] ==x==</code></p>')
    expect(page('```\n[[Quotes]]\n```')).toContain('[[Quotes]]')
  })
})

describe('what must not load or run', () => {
  it('shows a picture as its name', () => {
    for (const markdown of ['![[map.png|400]]', '![map.png](/map.png)']) {
      expect(page(markdown)).toBe('<p><a href="/map.png">Picture: map.png</a></p>')
    }
    expect(page('![x](https://example.com/x.png)')).not.toContain('<img')
  })

  it('leaves HTML out, and keeps a new line', () => {
    expect(page('a<script>alert(1)</script>b')).not.toContain('<script')
    expect(page('<!-- a note -->\n\nText')).not.toContain('a note')
    expect(page('one<br>two')).toMatch(/one<br\/>\s*two/)
  })
})

describe('headings', () => {
  it('go one step down, each with an address of its own', () => {
    expect(page('## Fees\n\n### What it costs?\n\n## Fees')).toBe(
      '<h3 id="fees">Fees</h3>\n<h4 id="what-it-costs">What it costs?</h4>\n<h3 id="fees-1">Fees</h3>',
    )
  })
})

describe('callouts', () => {
  it('has the name on the first line, and the rest under it', () => {
    expect(page('> [!warning] Mind **this**\n> First.\n>\n> Second.')).toBe(
      '<div class="callout is-warn">\n<p class="callout-name">Mind <strong>this</strong></p>\n<p>First.</p>\n<p>Second.</p>\n</div>',
    )
  })

  it('is named after its kind when it has no name', () => {
    expect(page('> [!note]\n> Only this.')).toContain(
      '<div class="callout is-info">\n<p class="callout-name">Note</p>\n<p>Only this.</p>',
    )
    expect(page('> [!NOTE]')).toContain('<p class="callout-name">Note</p>')
  })

  it('can be folded', () => {
    expect(page('> [!tip]- More\n> Here.')).toContain(
      '<details class="callout is-ok">\n<summary class="callout-name">More</summary>',
    )
    expect(page('> [!tip]+ More\n> Here.')).toContain('<details class="callout is-ok" open="">')
  })

  it('leaves an ordinary quotation alone', () => {
    expect(page('> Just said.')).toBe('<blockquote>\n<p>Just said.</p>\n</blockquote>')
  })
})

describe('marked words', () => {
  it('are marked, and a sum is not', () => {
    expect(page('This is ==new== here')).toBe('<p>This is <mark>new</mark> here</p>')
    expect(page('a == b and c == d')).toBe('<p>a == b and c == d</p>')
  })
})
