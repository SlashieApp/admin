/**
 * On a phone, Back closes what lies over the page first, and leaves the page
 * second. While something covers the page, the browser's history holds one more
 * step for the same address. Closing it another way takes that step back.
 */
export type StepHistory = {
  push: () => void
  back: () => void
  href: () => string
}

export type BackStep = {
  /** Something covers the page. Call what comes back once it has gone. */
  cover: (close: () => void) => () => void
  /** The browser went a step back or forward. */
  moved: () => void
  /**
   * A link in what covers the page was followed. True when the new page has to
   * take the place of the extra step, or Back would need two presses there.
   */
  follow: () => boolean
}

export function createBackStep(
  history: StepHistory,
  later: (run: () => void) => void = queueMicrotask,
): BackStep {
  /** How to close each thing that is open. The one on top is the last. */
  let open: { close: () => void }[] = []
  /** The address the extra step was made for, while there is one. */
  let heldAt: string | null = null
  let ownMove = false
  let waiting = false

  // One thing can open as another closes. Only what is left of that counts.
  function settle() {
    if (waiting) return
    waiting = true
    later(() => {
      waiting = false
      if (open.length > 0 && heldAt === null) {
        heldAt = history.href()
        history.push()
      } else if (open.length === 0 && heldAt !== null) {
        // The page put something else in the address: that step is now its own.
        const same = heldAt === history.href()
        heldAt = null
        if (!same) return
        ownMove = true
        history.back()
      }
    })
  }

  return {
    cover(close) {
      const one = { close }
      open = [...open, one]
      settle()
      return () => {
        open = open.filter((other) => other !== one)
        settle()
      }
    },
    moved() {
      if (ownMove) {
        ownMove = false
        return
      }
      if (heldAt === null) return
      heldAt = null
      open.at(-1)?.close()
      settle()
    },
    follow() {
      const held = heldAt !== null
      heldAt = null
      return held
    },
  }
}

/** The one for this browser tab. The frame passes it the browser's moves. */
export const backStep = createBackStep({
  push: () => window.history.pushState(null, ''),
  back: () => window.history.back(),
  href: () => window.location.href,
})
