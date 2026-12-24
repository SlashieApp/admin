/** The second press of a double click comes sooner than this. It answers nothing. */
export const DOUBLE_PRESS_MS = 300

/**
 * What was pressed has closed, so the second press of a double click would fall
 * on whatever lay under it. That one is dropped, and the focus stays where it
 * is. `first` is when the first press came, as its event says.
 */
export function dropSecondPress(first: number) {
  const done = new AbortController()
  const options = { capture: true, signal: done.signal }
  let dropped = false

  function drop(event: MouseEvent) {
    event.preventDefault()
    event.stopPropagation()
  }

  window.addEventListener(
    'mousedown',
    (event) => {
      dropped = event.timeStamp - first < DOUBLE_PRESS_MS
      if (dropped) drop(event)
      else done.abort()
    },
    options,
  )
  window.addEventListener(
    'click',
    (event) => {
      // Enter and Space have no `detail`.
      if (dropped && event.detail > 0) drop(event)
      done.abort()
    },
    options,
  )
}
