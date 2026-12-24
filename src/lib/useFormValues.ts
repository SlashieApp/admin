'use client'

import { useState } from 'react'

import { keepEdits, sameValues } from '@/lib/keepEdits'

/** Why a form was not saved. `field` names the field it is about, if it is one. */
export type FormProblem = { text: string; field: string | null }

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
