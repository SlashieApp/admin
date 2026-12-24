/** What waits for a person at Slashie: reports, right to work checks, feedback. */
export type WaitingKind = 'reports' | 'checks' | 'feedback'

/** Reports come first: they are about people's safety. */
export const WAITING_KINDS: readonly WaitingKind[] = [
  'reports',
  'checks',
  'feedback',
]

export type WaitingCounts = Record<WaitingKind, number>

/** Whether these counts, as far as they are known, are still right. */
export function sameCounts(
  known: Partial<WaitingCounts>,
  now: WaitingCounts,
): boolean {
  return (Object.keys(known) as WaitingKind[]).every(
    (kind) => known[kind] === now[kind],
  )
}

/** The number in a small badge. The whole number is read out beside it. */
export function badgeText(count: number): string {
  return count > 99 ? '99+' : String(count)
}

export function toWaitingCounts(source: {
  adminOpsSummary: { openReports: number; rightToWorkWaiting: number }
  adminFeedbackSummary: { open: number }
}): WaitingCounts {
  return {
    reports: source.adminOpsSummary.openReports,
    checks: source.adminOpsSummary.rightToWorkWaiting,
    feedback: source.adminFeedbackSummary.open,
  }
}
