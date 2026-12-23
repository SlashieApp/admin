import { describe, expect, it } from 'vitest'

import { openFirstPage } from './openFirst'

type Row = { id: string; status: string }

/** The API's own rules: newest first, one status or all, a cursor that is the last row's id. */
function api(rows: Row[]) {
  const calls: string[] = []
  return {
    calls,
    read: async (input: {
      status: 'OPEN' | 'ALL'
      after: string | null
      first: number
    }) => {
      calls.push(input.status)
      const from = input.after
        ? rows.findIndex((row) => row.id === input.after) + 1
        : 0
      const rest = rows
        .slice(from)
        .filter((row) => input.status === 'ALL' || row.status === 'OPEN')
      const items = rest.slice(0, Math.min(input.first, 100))
      return {
        items,
        nextCursor: rest.length > items.length ? items.at(-1)!.id : null,
      }
    },
  }
}

const rows = (statuses: string): Row[] =>
  [...statuses].map((letter, index) => ({
    id: `r${index}`,
    status: letter === 'o' ? 'OPEN' : letter === 'r' ? 'REVIEWED' : 'ACTIONED',
  }))

async function everyPage(list: Row[], first: number) {
  const { read, calls } = api(list)
  const pages: Row[][] = []
  let after: string | null = null
  do {
    const page: Awaited<ReturnType<typeof openFirstPage<Row, 'ALL'>>> =
      await openFirstPage(read, { status: 'ALL', after, first })
    pages.push(page.items)
    after = page.nextCursor
  } while (after && pages.length < 50)
  return { pages, calls }
}

describe('openFirstPage', () => {
  it('puts every open row before the first other one, across pages', async () => {
    const list = rows('aaoaaraaoaaaao')
    const { pages } = await everyPage(list, 4)
    const seen = pages.flat()
    expect(seen).toEqual([
      ...list.filter((row) => row.status === 'OPEN'),
      ...list.filter((row) => row.status !== 'OPEN'),
    ])
    expect(pages.map((page) => page.length)).toEqual([4, 4, 4, 2])
  })

  it('loses nothing and repeats nothing, whatever the mix and the page size', async () => {
    const mixes = ['', 'o', 'a', 'ooooo', 'aaaaa', 'oooaaa', 'aaaooo', 'oaoaoaoaoa', 'raoroaaoorra']
    for (const mix of mixes) {
      for (const first of [1, 2, 3, 5, 25]) {
        const list = rows(mix)
        const { pages } = await everyPage(list, first)
        const seen = pages.flat()
        expect(seen).toHaveLength(list.length)
        expect(new Set(seen.map((row) => row.id)).size).toBe(list.length)
        const open = list.filter((row) => row.status === 'OPEN')
        expect(seen.slice(0, open.length)).toEqual(open)
        // Every page is full except the last, and no page is empty by accident.
        for (const page of pages.slice(0, -1)) expect(page).toHaveLength(first)
        if (list.length > 0) expect(pages.at(-1)!.length).toBeGreaterThan(0)
      }
    }
  })

  it('fills the usual first page with two questions, asked together', async () => {
    const { read, calls } = api(rows('aaoaaaoaaaaaaaaa'))
    const page = await openFirstPage(read, { status: 'ALL', first: 5 })
    expect(page.items.map((row) => row.id)).toEqual(['r2', 'r6', 'r0', 'r1', 'r3'])
    expect(calls).toEqual(['OPEN', 'ALL'])
  })

  it('asks once for one status', async () => {
    const { read, calls } = api(rows('aaoaao'))
    const page = await openFirstPage(read, { status: 'OPEN', first: 1 })
    expect(page).toEqual({
      items: [{ id: 'r2', status: 'OPEN' }],
      nextCursor: 'r2',
    })
    expect(calls).toEqual(['OPEN'])
  })

  it('reads on when a whole page of the API is open rows', async () => {
    const list = rows('o'.repeat(150) + 'a')
    const { pages } = await everyPage(list, 100)
    expect(pages.map((page) => page.length)).toEqual([100, 51])
    expect(pages[1]!.at(-1)).toEqual(list.at(-1))
  })
})
