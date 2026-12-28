import { describe, expect, it } from 'vitest'

import {
  besidePath,
  findPage,
  foldersOf,
  folderWords,
  headingId,
  markedParts,
  parseWikiView,
  propertyName,
  startPage,
  wikiName,
  wikiPath,
  wikiTree,
  withoutTitle,
} from './wiki'

describe('the address of a page', () => {
  it('holds all that is shown', () => {
    const path = wikiPath({ repo: 'MARKETING', path: '01-Plan/My page.md', q: 'fees' })
    expect(path).toBe('/wiki?repo=marketing&path=01-Plan%2FMy+page.md&q=fees')
    expect(parseWikiView(new URL(path, 'https://a.example').searchParams)).toEqual({
      repo: 'MARKETING',
      path: '01-Plan/My page.md',
      page: '',
      q: 'fees',
    })
  })

  it('is short for the wiki itself, and ends with the heading', () => {
    expect(wikiPath()).toBe('/wiki')
    expect(wikiPath({ page: 'Quotes' }, 'What it costs?')).toBe(
      '/wiki?page=Quotes#what-it-costs',
    )
  })

  it('reads what is not known as the wiki', () => {
    expect(parseWikiView(new URLSearchParams('repo=secrets')).repo).toBe('WIKI')
  })
})

describe('names', () => {
  it.each([
    ['04-Business/Business-Decision-Log.md', 'Business Decision Log'],
    ['Social-Plan-2026-12-28.md', 'Social Plan 2026-12-28'],
    ['05-Task-Detail.md', '05 Task Detail'],
    ['README.md', 'README'],
  ])('%s', (path, name) => {
    expect(wikiName(path)).toBe(name)
  })

  it('says the folders of a page', () => {
    expect(folderWords('02-Engineering/api/Notes.md')).toBe('02 Engineering / api')
    expect(folderWords('Home.md')).toBe('')
    expect(foldersOf('a/b/c.md')).toEqual(['a', 'a/b'])
    expect(propertyName('last_updated')).toBe('Last updated')
  })

  it('gives a heading the address that GitHub gives it', () => {
    expect(headingId('4. Fees & “costs”: what?')).toBe('4-fees--costs-what')
  })
})

describe('the tree', () => {
  const paths = ['10-Last/A.md', '2-Next/b/Deep.md', '2-Next/B.md', '2-Next/A.md', 'Home.md']

  it('has folders in folders, with 2 before 10', () => {
    const root = wikiTree(paths)
    expect(root.files).toEqual(['Home.md'])
    expect(root.folders.map((one) => one.path)).toEqual(['2-Next', '10-Last'])
    expect(root.folders[0]).toMatchObject({
      files: ['2-Next/A.md', '2-Next/B.md'],
      folders: [{ name: 'b', path: '2-Next/b', files: ['2-Next/b/Deep.md'] }],
    })
  })

  it('knows where to begin', () => {
    expect(startPage(paths)).toBe('Home.md')
    expect(startPage(['a/B.md', 'README.md'])).toBe('README.md')
    expect(startPage([])).toBeNull()
  })
})

describe('findPage: the page a [[link]] means', () => {
  const paths = ['a/deep/Notes.md', 'b/Notes.md', 'b/Fees.md', 'README.md', 'b/README.md']

  it.each([
    ['fees', '', 'b/Fees.md'],
    ['b/Notes', '', 'b/Notes.md'],
    ['Notes.md', '', 'b/Notes.md'],
    ['Notes', 'a/deep/Other.md', 'a/deep/Notes.md'],
    ['README', '', 'README.md'],
    ['README', 'b/Fees.md', 'b/README.md'],
    ['otes', '', null],
    ['', '', null],
  ])('%s from %s', (target, from, found) => {
    expect(findPage(paths, target, from)).toBe(found)
  })
})

describe('besidePath: an ordinary link to another file', () => {
  it.each([
    ['a/b.md', 'c.md', 'a/c.md'],
    ['a/b.md', './c.md', 'a/c.md'],
    ['a/b.md', '../x/c.md', 'x/c.md'],
    ['a/b.md', '/c.md', 'c.md'],
    ['a/b.md', '../../c.md', null],
  ])('%s and %s', (from, relative, path) => {
    expect(besidePath(from, relative)).toBe(path)
  })
})

describe('withoutTitle', () => {
  it('leaves out a first heading that repeats the name', () => {
    expect(withoutTitle('\n# Fees\n\nText', 'Fees')).toBe('\nText')
    expect(withoutTitle('# Fees', 'Fees')).toBe('')
    expect(withoutTitle('# Costs\n\nText', 'Fees')).toBe('# Costs\n\nText')
    expect(withoutTitle('## Fees\n\nText', 'Fees')).toBe('## Fees\n\nText')
  })
})

describe('markedParts', () => {
  it('marks each word that was looked for, in any case', () => {
    expect(markedParts('A Quote has a fee (net).', 'quote fee')).toEqual([
      { text: 'A ', isFound: false },
      { text: 'Quote', isFound: true },
      { text: ' has a ', isFound: false },
      { text: 'fee', isFound: true },
      { text: ' (net).', isFound: false },
    ])
    expect(markedParts('a (b', '(')).toHaveLength(3)
    expect(markedParts('a', '  ')).toEqual([{ text: 'a', isFound: false }])
  })
})
