/**
 * How each list was left: its address, the rows it had and the one that was
 * opened. Back from a task or a person shows the same list at once, at the same
 * row. In this tab's memory only, as it holds people's names.
 */

/** Enough for the Inbox, and a few filters and pages back. The oldest go first. */
const PAGES_KEPT = 16

export function createListMemory() {
  const addresses = new Map<string, string>()
  const opened = new Map<string, string>()
  const pages = new Map<string, unknown>()
  let backTo: string | null = null

  return {
    /** The list at `root`, such as `/tasks`, now has this address. */
    left(root: string, address: string) {
      addresses.set(root, address)
    },
    /** Where the list was left, or its own address. */
    addressOf(root: string): string {
      return addresses.get(root) ?? root
    },
    open(root: string, id: string) {
      opened.set(root, id)
    },
    /** The row that was opened last. */
    openedIn(root: string): string | null {
      return opened.get(root) ?? null
    },
    keepPage(key: string, page: unknown) {
      pages.delete(key)
      pages.set(key, page)
      const [oldest] = pages.keys()
      if (pages.size > PAGES_KEPT && oldest !== undefined) pages.delete(oldest)
    },
    pageAt<T>(key: string): T | null {
      return (pages.get(key) as T | undefined) ?? null
    },
    /** A Back link goes to the list. The browser does not know where it was. */
    goBackTo(root: string) {
      backTo = root
    },
    /** Whether a Back link led here. It counts once. */
    cameBackTo(root: string): boolean {
      const here = backTo === root
      backTo = null
      return here
    },
    forget() {
      addresses.clear()
      opened.clear()
      pages.clear()
      backTo = null
    },
  }
}

/** The one for this browser tab. */
export const listMemory = createListMemory()

type BrowserSteps = {
  currentEntry: { index: number } | null
  entries: () => { url: string | null }[]
}

/** The address one step back in this tab. Null in a browser that does not say. */
export function stepBefore(
  steps = (window as { navigation?: BrowserSteps }).navigation,
): string | null {
  const at = steps?.currentEntry?.index ?? 0
  return at > 0 ? (steps?.entries()[at - 1]?.url ?? null) : null
}
