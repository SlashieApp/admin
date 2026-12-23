/**
 * The API pages forward only: a page knows where the next one starts, not where
 * the one before it did. So Next is remembered for this tab, and Previous works
 * after Back, Forward and a reload too.
 */
const KEY = 'page-before'

type TabStorage = Pick<Storage, 'getItem' | 'setItem'>

function tabStorage(): TabStorage | null {
  try {
    return typeof window === 'undefined' ? null : window.sessionStorage
  } catch {
    return null
  }
}

/** The page at `opened` was reached with Next from the page at `from`. */
export function rememberPage(
  list: string,
  opened: string,
  from: string,
  storage: TabStorage | null = tabStorage(),
) {
  try {
    storage?.setItem(`${KEY}:${list}:${opened}`, from)
  } catch {
    // Storage is full or blocked. First still works.
  }
}

/** Where the page before this one starts. '' is the first page, null is not known. */
export function pageBefore(
  list: string,
  after: string,
  storage: TabStorage | null = tabStorage(),
): string | null {
  if (!after) return null
  return storage?.getItem(`${KEY}:${list}:${after}`) ?? null
}

/** Another page starts at its first row, wherever the pager of this one is. */
export function toListTop() {
  window.scrollTo(0, 0)
  // Beside the map the list scrolls in its own card.
  document.querySelector('.list-card')?.scrollTo(0, 0)
}

/** What the pager under a list offers, and where each button goes. */
export function listPages({
  list,
  after,
  nextCursor,
  show,
}: {
  /** The list's own address: its filters and page size, without the page. */
  list: string
  after: string
  nextCursor: string | null
  show: (after: string) => void
}) {
  const before = pageBefore(list, after)
  return {
    hasNext: nextCursor !== null,
    hasPrev: before !== null,
    hasFirst: after !== '',
    onNext: () => {
      if (nextCursor === null) return
      rememberPage(list, nextCursor, after)
      show(nextCursor)
    },
    onPrev: () => show(before ?? ''),
    onFirst: () => show(''),
  }
}
