'use client'

import { useMediaQuery } from '@/lib/useMediaQuery'

export function usePrefersReducedMotion(): boolean {
  return useMediaQuery('(prefers-reduced-motion: reduce)')
}
