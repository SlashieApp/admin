'use client'

import { useCallback, useRef, useState } from 'react'

import { keepEdits } from '@/lib/keepEdits'

/**
 * The values of a form whose page can load again while someone types in it.
 * What they typed stays; the rest follows the API.
 */
export function useFormValues<T extends object>() {
  /** Null until the first answer. */
  const [values, setValues] = useState<T | null>(null)
  const loaded = useRef<T | null>(null)

  /** The page has loaded, for the first time or again. */
  const onLoaded = useCallback((fresh: T) => {
    const before = loaded.current
    loaded.current = fresh
    setValues((typed) => (typed && before ? keepEdits(typed, before, fresh) : fresh))
  }, [])

  /** The form was saved, so it shows what the API kept. */
  const onSaved = useCallback((saved: T) => {
    loaded.current = saved
    setValues(saved)
  }, [])

  return { values, setValues, onLoaded, onSaved }
}
