/**
 * The fields of a filter bar hold what a person is choosing. The address holds
 * what is applied. The bar writes the address itself, and the address also
 * changes without it (Clear, Back, a link from the menu). Only then do the
 * fields start again, so a change the bar made never takes the cursor out of
 * the field someone is typing in.
 */
export type FilterForm = {
  /** Changes when the fields must start again from the address. */
  key: number
  /** The filters in the address when we last looked. */
  value: string
  /** What the bar asked for that is not in the address yet, oldest first. */
  sent: readonly string[]
  /** The field the last step was typed in. Typing on in it is the same step. */
  typing: string | null
}

export function startFilterForm(value: string): FilterForm {
  return { key: 0, value, sent: [], typing: null }
}

/** What the address will hold once everything the bar asked for has landed. */
export function filterFormTarget(form: FilterForm): string {
  return form.sent.at(-1) ?? form.value
}

/** The bar asked for these filters. `typing` names the field when it was typed. */
export function filterFormSent(
  form: FilterForm,
  value: string,
  typing: string | null,
): FilterForm {
  return { ...form, sent: [...form.sent, value], typing }
}

/** The address now holds these filters. */
export function filterFormSeen(form: FilterForm, value: string): FilterForm {
  if (value === form.value) return form
  const at = form.sent.indexOf(value)
  if (at === -1) return { ...startFilterForm(value), key: form.key + 1 }
  return { ...form, value, sent: form.sent.slice(at + 1) }
}

/** Typed fields wait for a pause. A menu or a tick box is a finished choice. */
export function waitsForPause(field: {
  tagName: string
  type?: string
}): boolean {
  return (
    field.tagName === 'INPUT' &&
    field.type !== 'checkbox' &&
    field.type !== 'radio'
  )
}

/**
 * Puts filters in the address. Nothing is asked of the web server, so the list
 * starts loading at once. `sameStep` replaces the last step in the browser's
 * history: Back undoes a whole search, not one letter of it.
 */
export function showFilters(path: string, sameStep = false) {
  if (sameStep) window.history.replaceState(null, '', path)
  else window.history.pushState(null, '', path)
}
