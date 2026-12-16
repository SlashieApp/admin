import { describe, expect, it } from 'vitest'

import {
  codeToCheck,
  formatBirthDate,
  formatShareCode,
  passedDates,
  RIGHT_TO_WORK_STATES,
  rightToWorkErrorMessage,
  rightToWorkState,
  type RightToWorkView,
} from './rightToWork'

const check = (patch: Partial<RightToWorkView>): RightToWorkView => ({
  status: 'NOT_STARTED',
  recheckDue: false,
  renewalPending: false,
  ...patch,
})

const NOW = new Date(2026, 11, 16, 12, 0, 0)

describe('rightToWorkState', () => {
  it('names every state the panel shows', () => {
    expect(rightToWorkState(null)).toBe('nothingSent')
    expect(rightToWorkState(check({}))).toBe('nothingSent')
    expect(rightToWorkState(check({ status: 'PENDING' }))).toBe('waiting')
    expect(rightToWorkState(check({ status: 'VERIFIED' }))).toBe('verified')
    expect(rightToWorkState(check({ status: 'VERIFIED', recheckDue: true }))).toBe('recheckDue')
    expect(
      rightToWorkState(check({ status: 'VERIFIED', recheckDue: true, renewalPending: true })),
    ).toBe('renewalWaiting')
    expect(rightToWorkState(check({ status: 'FAILED' }))).toBe('failed')
    expect(rightToWorkState(check({ status: 'EXPIRED' }))).toBe('expired')
  })

  it('offers Passed and Failed only while a code waits', () => {
    const recordable = Object.entries(RIGHT_TO_WORK_STATES)
      .filter(([, view]) => view.canRecord)
      .map(([name]) => name)
    expect(recordable).toEqual(['waiting', 'renewalWaiting'])
  })
})

describe('codeToCheck', () => {
  it('is the renewal code while one waits, else the first code', () => {
    expect(codeToCheck(check({ status: 'PENDING', shareCode: 'WAAAAAAAA' }))).toBe('WAAAAAAAA')
    expect(
      codeToCheck(
        check({
          status: 'VERIFIED',
          shareCode: 'WAAAAAAAA',
          renewalPending: true,
          renewalShareCode: 'WBBBBBBBB',
        }),
      ),
    ).toBe('WBBBBBBBB')
    expect(codeToCheck(null)).toBeNull()
    expect(codeToCheck(check({ shareCode: '' }))).toBeNull()
  })
})

describe('formatting', () => {
  it('shows a share code in threes', () => {
    expect(formatShareCode('wab12cd34')).toBe('WAB 12C D34')
    expect(formatShareCode('WAB 12C D34')).toBe('WAB 12C D34')
  })

  it('reads a date of birth as a calendar day', () => {
    expect(formatBirthDate('1990-03-04T00:00:00.000Z')).toBe('4 March 1990')
    expect(formatBirthDate(null)).toBe('—')
  })
})

describe('passedDates', () => {
  it('sends no dates for a right with no time limit', () => {
    expect(passedDates('', '', NOW)).toEqual({ expiresAt: null, recheckAt: null })
  })

  it('sends the end of the end date, and leaves the recheck to the API', () => {
    const result = passedDates('2027-03-04', '', NOW)
    expect(result).toEqual({
      expiresAt: new Date(2027, 2, 4, 23, 59, 59, 999).toISOString(),
      recheckAt: null,
    })
  })

  it('takes a recheck date before the end date', () => {
    const result = passedDates('2027-03-04', '2027-02-01', NOW)
    expect(result).toEqual({
      expiresAt: new Date(2027, 2, 4, 23, 59, 59, 999).toISOString(),
      recheckAt: new Date(2027, 1, 1).toISOString(),
    })
  })

  it('refuses dates that cannot be right', () => {
    expect(passedDates('2026-12-01', '', NOW)).toHaveProperty('error')
    expect(passedDates('2027-02-31', '', NOW)).toHaveProperty('error')
    expect(passedDates('', '2027-02-01', NOW)).toHaveProperty('error')
    expect(passedDates('2027-03-04', '2027-03-05', NOW)).toHaveProperty('error')
  })
})

describe('rightToWorkErrorMessage', () => {
  it('puts the API codes in plain words and passes anything else through', () => {
    expect(rightToWorkErrorMessage('RIGHT_TO_WORK_NOT_SUBMITTED')).toMatch(/no share code/)
    expect(rightToWorkErrorMessage('Network down')).toBe('Network down')
  })
})
