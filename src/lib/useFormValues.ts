'use client'

import { useLayoutEffect, useState, type RefObject } from 'react'

import { keepEdits, sameValues } from '@/lib/keepEdits'

/** Why a form was not saved. `field` names the field it is about, if it is one. */
export type FormProblem = { text: string; field: string | null }

/** The field that a problem is about gets the focus, with what is said under it. */
export function useProblemFocus(
  form: RefObject<HTMLFormElement | null>,
  problem: FormProblem | null,
) {
  useLayoutEffect(() => {
    if (!problem?.field) return
    const named = form.current?.elements.namedItem(problem.field)
    // Ticks that share a name come as a list.
    const wrong = named instanceof RadioNodeList ? named[0] : named
    if (!(wrong instanceof HTMLElement)) return
    wrong.focus()
    // Also what is said under it, or under all of the ticks.
    wrong.closest('.field, .fieldset')?.scrollIntoView({ block: 'nearest' })
  }, [form, problem])
}

/**
 * The values of a form in a `SideSheet`. Each time it opens it starts from what
 * is saved. The page behind it can load again while someone types: what they
 * typed stays then too.
 */
export function useSheetValues<T extends object>(open: boolean, saved: T) {
  const [values, setValues] = useState(saved)
  const [problem, setProblem] = useState<FormProblem | null>(null)
  const [from, setFrom] = useState({ open, saved })
  if (open !== from.open || !sameValues(saved, from.saved)) {
    setFrom({ open, saved })
    // While it slides away, what was in it stays to be seen.
    if (open) setValues(from.open ? keepEdits(values, from.saved, saved) : saved)
    if (open && !from.open) setProblem(null)
  }
  return {
    values,
    change(patch: Partial<T>) {
      setValues((current) => ({ ...current, ...patch }))
      setProblem(null)
    },
    /** Something in it is not saved yet. */
    isDirty: !sameValues(values, saved),
    problem,
    fail(text: string, field: string | null = null) {
      setProblem({ text, field })
    },
  }
}
