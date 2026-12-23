import { shortDay } from '@/lib/dossier'
import { parseMoney } from '@/lib/listParams'

export type Choice = { value: string; label: string }

/** One field of a filter. Empty is nothing chosen, which every kind can be. */
export type FilterField = {
  name: string
  /** In the sheet, where the fields of all the filters are together. */
  label: string
  /** In the filter's own small form, where its button has its name. */
  short?: string
  /** What the address holds. */
  value: string
  /** On a line of its own in the sheet. */
  wide?: boolean
} & (
  | { kind: 'choice'; options: readonly Choice[] }
  | { kind: 'switch'; whenOn: string }
  /** `known`: values to offer. Any other text will do as well. */
  | { kind: 'text'; placeholder?: string; known?: readonly string[] }
  | { kind: 'money' }
  | { kind: 'date' }
)

export type FieldKind = FilterField['kind']

export type Filter = {
  name: string
  /** What is on in it. */
  on: readonly FilterOn[]
  /** None for a filter that is set somewhere else, such as on the map. */
  fields: readonly FilterField[]
  /** After the name of a switch: how many there are. */
  count?: number
}

/** Typed fields wait for a pause. A choice from a menu or a tick is finished. */
export function waitsForPause(kind: FieldKind): boolean {
  return kind !== 'choice' && kind !== 'switch'
}

/** What is wrong with what is typed. An amount that is none filters nothing. */
export function fieldError(kind: FieldKind, text: string): string | null {
  return kind === 'money' && text.trim() && parseMoney(text) === null
    ? 'Enter an amount, for example 40.'
    : null
}

/** A part of a filter that is on, and the fields to empty to take it off. */
export type FilterOn = {
  /** After the name of the filter: "from £40". Empty when the name says it all. */
  words: string
  fields: readonly string[]
}

/** The parts of a filter that are on. The others have null for words. */
export function filterOn(
  ...parts: [words: string | null, ...fields: string[]][]
): FilterOn[] {
  return parts.flatMap(([words, ...fields]) =>
    words === null ? [] : [{ words, fields }],
  )
}

/** "Budget: from £40", or only the name. */
export function filterWords(name: string, on: readonly FilterOn[]): string {
  const words = on.map((part) => part.words).filter(Boolean).join(', ')
  return words ? `${name}: ${words}` : name
}

/** What a filter with two ends lets through: "from £40", "up to £90", "£40 to £90". */
export function rangeWords(from: string, to: string): string | null {
  if (from && to) return `${from} to ${to}`
  if (from) return `from ${from}`
  return to ? `up to ${to}` : null
}

/** The same for two days, such as `2026-12-01`: "from 1 Dec". */
export function dayRange(from: string, to: string, now?: number): string | null {
  const words = (day: string) => shortDay(day, { now, timeZone: 'UTC' })
  return rangeWords(words(from), words(to))
}

/** The fields that someone has changed, by name. */
export type FieldData = Pick<FormData, 'has' | 'get'>

/** Reads those fields. A filter whose field was not changed stays as it is. */
export function fieldReader(data: FieldData) {
  return function read<T>(name: string, current: T, parse: (raw: string) => T): T {
    return data.has(name) ? parse(String(data.get(name) ?? '')) : current
  }
}
