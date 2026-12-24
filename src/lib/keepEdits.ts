/** Whether two forms say the same. */
export function sameValues<T extends object>(one: T, other: T): boolean {
  return JSON.stringify(one) === JSON.stringify(other)
}

/**
 * A form's values after its page has loaded again: what someone changed since
 * the last load stays, and everything else is as the API has it now.
 */
export function keepEdits<T extends object>(typed: T, loaded: T, next: T): T {
  const kept = Object.entries(typed).filter(
    ([field, value]) =>
      JSON.stringify(value) !== JSON.stringify(loaded[field as keyof T]),
  )
  return { ...next, ...Object.fromEntries(kept) }
}
