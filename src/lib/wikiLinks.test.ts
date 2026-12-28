import { describe, expect, it } from 'vitest'

import { wikiLinks } from './wikiLinks'

const GITHUB = 'https://github.com/example/wiki/blob/main/'
const links = wikiLinks({
  repo: 'WIKI',
  path: '01-Product/Task lifecycle.md',
  paths: ['01-Product/Task lifecycle.md', '01-Product/Quotes.md', 'Home.md'],
  url: `${GITHUB}01-Product/Task%20lifecycle.md`,
})

describe('where the links on a page go', () => {
  it.each([
    ['Quotes', '', '/wiki?path=01-Product%2FQuotes.md'],
    ['Quotes', 'What it costs?', '/wiki?path=01-Product%2FQuotes.md#what-it-costs'],
    ['', 'The end', '#the-end'],
    ['Nowhere', '', null],
  ])('[[%s#%s]]', (page, heading, href) => {
    expect(links.linkTo(page, heading)).toBe(href)
  })

  it.each([
    ['https://example.com/a', 'https://example.com/a'],
    ['mailto:help@example.com', 'mailto:help@example.com'],
    ['#fees', '#fees'],
    ['Quotes.md', '/wiki?path=01-Product%2FQuotes.md'],
    ['../Home.md#start', '/wiki?path=Home.md#start'],
    ['Task%20lifecycle.md', '/wiki?path=01-Product%2FTask+lifecycle.md'],
    ['map one.png', `${GITHUB}01-Product/map%20one.png`],
    ['../../../etc', null],
    ['javascript:alert(1)', null],
    ['data:text/html,x', null],
    ['//evil.example/x', null],
  ])('%s', (url, href) => {
    expect(links.hrefTo(url)).toBe(href)
  })
})
