type Rows<T> = { items: T[]; nextCursor?: string | null }

/** Asks the API for one page: one status, or all of them, newest first. */
type ReadRows<T, S extends string> = (input: {
  status: S | 'OPEN' | 'ALL'
  after: string | null
  first: number
}) => Promise<Rows<T>>

/** Marks a cursor that is past the open rows. */
const PAST_OPEN = 'rest:'

/** The most rows the API gives at once. */
const MOST = 100

/**
 * One page of a list. With every status in it, the open rows come first, on
 * every page and not only inside one. The API cannot sort that way, so the open
 * rows are read to their end, and then every row again without the open ones.
 */
export async function openFirstPage<
  T extends { id: string; status: string },
  S extends string,
>(
  read: ReadRows<T, S>,
  { status, after, first }: { status: S; after?: string | null; first: number },
): Promise<{ items: T[]; nextCursor: string | null }> {
  if (status !== 'ALL') {
    const page = await read({ status, after: after || null, first })
    return { items: page.items, nextCursor: page.nextCursor ?? null }
  }

  if (after?.startsWith(PAST_OPEN)) {
    const start = after.slice(PAST_OPEN.length)
    const rows = await read({
      status: 'ALL',
      after: start || null,
      first: first + 1,
    })
    return notOpen(read, rows, first, start)
  }

  // Both at once: most days one page holds the open rows and the first others.
  const [open, newest] = await Promise.all([
    read({ status: 'OPEN', after: after || null, first }),
    read({ status: 'ALL', after: null, first: first + 1 }),
  ])
  if (open.nextCursor) {
    return { items: open.items, nextCursor: open.nextCursor }
  }
  const rest = await notOpen(read, newest, first - open.items.length, '')
  return {
    items: [...open.items, ...rest.items],
    nextCursor: rest.nextCursor,
  }
}

/** The next `size` rows that are not open, from `rows` on. `start` is the row before them. */
async function notOpen<
  T extends { id: string; status: string },
  S extends string,
>(
  read: ReadRows<T, S>,
  rows: Rows<T>,
  size: number,
  start: string,
): Promise<{ items: T[]; nextCursor: string | null }> {
  const found = rows.items.filter((row) => row.status !== 'OPEN')
  let cursor = rows.nextCursor
  // One row more than the page holds says that there is a next page.
  while (cursor && found.length <= size) {
    const more = await read({ status: 'ALL', after: cursor, first: MOST })
    found.push(...more.items.filter((row) => row.status !== 'OPEN'))
    cursor = more.nextCursor
  }
  const items = found.slice(0, size)
  return {
    items,
    nextCursor:
      found.length > size ? PAST_OPEN + (items.at(-1)?.id ?? start) : null,
  }
}
