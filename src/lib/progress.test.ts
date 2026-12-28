import { describe, expect, it } from 'vitest'

import {
  boxesWords,
  priorityWords,
  progressId,
  progressStatus,
  progressSummary,
  reportOf,
  updatedWords,
  type ProgressReport,
} from './progress'

const NOW = Date.parse('2026-12-28T12:00:00Z')

describe('progress reports', () => {
  it('counts the parts, with what waits for someone first', () => {
    expect(
      progressSummary([
        { status: 'ON_TRACK' },
        { status: 'BLOCKED' },
        { status: 'ON_TRACK' },
        { status: null },
        { status: 'AT_RISK' },
      ]),
    ).toBe('1 blocked, 1 at risk, 2 on track, 1 no status')
    expect(progressSummary([])).toBe('')
  })

  it('never makes up a state or a priority that the page leaves out', () => {
    expect(progressStatus(null)).toEqual({ words: 'No status', tone: 'draft' })
    expect(priorityWords(null)).toBeNull()
    expect(priorityWords('HIGH')).toBe('High priority')
  })

  it.each([
    [{ lastUpdated: '2026-12-26', owner: 'Wren' }, 'Updated 26 Dec by Wren'],
    [{ lastUpdated: '2026-12-26', owner: null }, 'Updated 26 Dec'],
    [{ lastUpdated: null, owner: 'Wren' }, 'Owner: Wren'],
    [{ lastUpdated: 'soon', owner: null }, ''],
  ])('says when a page was updated: %o', (report, words) => {
    expect(updatedWords(report, NOW)).toBe(words)
  })

  it('says how many boxes are ticked, when there are any', () => {
    expect(boxesWords({ boxesDone: 4, boxesTotal: 6 })).toBe('4 of 6 done')
    expect(boxesWords({ boxesDone: 0, boxesTotal: 0 })).toBeNull()
  })

  it('finds the part a line of the analysis is about', () => {
    const app = { path: '06-Progress/Progress-App.md', domain: 'App' } as ProgressReport
    expect(reportOf(' app', [app])).toBe(app)
    expect(reportOf('web', [app])).toBeNull()
    expect(reportOf(null, [app])).toBeNull()
    expect(progressId(app.path)).toBe('progress-progress-app')
  })
})
