import { describe, expect, it } from 'vitest'

import {
  birthDateParts,
  codeToCheck,
  formatBirthDate,
  formatShareCode,
  passedDates,
  recordedMessage,
  recordQuestion,
  RIGHT_TO_WORK_CHECKS,
  rightToWorkCheckLabel,
  rightToWorkErrorMessage,
  rightToWorkInList,
  rightToWorkPanel,
  rightToWorkState,
  waitingCheck,
  waitingCheckWords,
  waitingSince,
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

})

const shareCodeWaiting = check({
  status: 'PENDING',
  method: 'SHARE_CODE',
  pendingMethod: 'SHARE_CODE',
  shareCode: 'WAAAAAAAA',
})
const passportWaiting = check({
  status: 'PENDING',
  method: 'MANUAL_PASSPORT',
  pendingMethod: 'MANUAL_PASSPORT',
})
const renewal = (pendingMethod: string) =>
  check({
    status: 'VERIFIED',
    method: 'SHARE_CODE',
    pendingMethod,
    recheckDue: true,
    renewalPending: true,
  })

describe('rightToWorkPanel', () => {
  it('names the kind of check that waits', () => {
    expect(rightToWorkPanel(shareCodeWaiting).check?.label).toBe('Share code')
    expect(rightToWorkPanel(passportWaiting).check?.label).toBe(
      'British or Irish passport, manual check',
    )
  })

  it('sends an admin to gov.uk for a share code and not for a passport', () => {
    expect(rightToWorkPanel(shareCodeWaiting).note).toContain('gov.uk')
    const passport = rightToWorkPanel(passportWaiting)
    expect(passport.note).toContain('passport')
    expect(passport.note).not.toMatch(/gov\.uk|code/)
  })

  it('records the check that waits, a first one or a renewal', () => {
    expect(rightToWorkPanel(shareCodeWaiting).record).toEqual({
      method: 'SHARE_CODE',
      direct: false,
    })
    expect(rightToWorkPanel(passportWaiting).record).toEqual({
      method: 'MANUAL_PASSPORT',
      direct: false,
    })
    expect(rightToWorkPanel(renewal('SHARE_CODE')).record).toEqual({
      method: 'SHARE_CODE',
      direct: false,
    })
    expect(rightToWorkPanel(renewal('MANUAL_PASSPORT')).record).toEqual({
      method: 'MANUAL_PASSPORT',
      direct: false,
    })
  })

  it('names the kind of renewal that waits, not the one on file', () => {
    expect(rightToWorkPanel(renewal('MANUAL_PASSPORT')).check).toBe(
      RIGHT_TO_WORK_CHECKS.MANUAL_PASSPORT,
    )
  })

  it('does not ask for what has come, once the right has ended', () => {
    const ended = check({ status: 'EXPIRED', method: 'SHARE_CODE' })
    expect(rightToWorkPanel(ended).note).toBe(
      'The right on record has ended. The worker has to send a share code or ask for a passport check.',
    )
    expect(
      rightToWorkPanel({
        ...ended,
        pendingMethod: 'SHARE_CODE',
        renewalPending: true,
      }).note,
    ).toBe(
      'Check the code on gov.uk with the date of birth, then record the result. The right on record has ended.',
    )
  })

  it('lets a passport check be recorded directly while nothing waits', () => {
    for (const view of [
      null,
      check({}),
      check({ status: 'FAILED', method: 'SHARE_CODE' }),
      check({ status: 'EXPIRED', method: 'SHARE_CODE' }),
      check({ status: 'VERIFIED', method: 'SHARE_CODE' }),
      check({ status: 'VERIFIED', method: 'SHARE_CODE', recheckDue: true }),
    ]) {
      expect(rightToWorkPanel(view).record).toEqual({
        method: 'MANUAL_PASSPORT',
        direct: true,
      })
    }
  })

  it('leaves the result of a provider to the provider', () => {
    const panel = rightToWorkPanel(
      check({ status: 'PENDING', method: 'PASSPORT', pendingMethod: 'PASSPORT' }),
    )
    expect(panel.record).toBeNull()
    expect(panel.check?.label).toContain('provider')
  })

  it('shows the kind of check behind the result on file', () => {
    expect(
      rightToWorkPanel(check({ status: 'VERIFIED', method: 'MANUAL_PASSPORT' })).check?.label,
    ).toBe('British or Irish passport, manual check')
    expect(rightToWorkPanel(check({})).check).toBeNull()
  })

  it('never tells a worker who can use a passport that only a share code will do', () => {
    for (const status of ['NOT_STARTED', 'FAILED', 'EXPIRED']) {
      expect(rightToWorkPanel(check({ status })).note).toContain('passport')
    }
    expect(
      rightToWorkPanel(check({ status: 'VERIFIED', recheckDue: true })).note,
    ).toContain('passport')
  })
})

describe('rightToWorkCheckLabel', () => {
  it('names each kind of check, and nothing for none or one it does not know', () => {
    expect(rightToWorkCheckLabel('SHARE_CODE')).toBe('Share code')
    expect(rightToWorkCheckLabel('MANUAL_PASSPORT')).toBe(
      'British or Irish passport, manual check',
    )
    expect(rightToWorkCheckLabel(null)).toBeNull()
    expect(rightToWorkCheckLabel('SOMETHING_NEW')).toBeNull()
  })
})

describe('a right to work in a list', () => {
  it('says what it is about where no heading does', () => {
    expect(rightToWorkInList(shareCodeWaiting)).toMatchObject({
      words: 'Waiting',
      alone: 'Check waiting',
      tone: 'warn',
    })
    expect(rightToWorkInList(null)).toMatchObject({
      words: 'Nothing sent',
      alone: 'No check yet',
      tone: 'draft',
    })
    expect(rightToWorkInList(check({ status: 'VERIFIED' })).tone).toBe('done')
  })

  it('shows the check that waits when the right on file has ended', () => {
    const ended = check({ status: 'EXPIRED' })
    expect(rightToWorkInList(ended).words).toBe('Expired')
    expect(
      rightToWorkInList({ ...ended, pendingMethod: 'SHARE_CODE' }).words,
    ).toBe('New check waiting')
  })

  it('names the kind of check that waits, and for how long', () => {
    const now = NOW.getTime()
    const sent = (daysAgo: number, hour: number) =>
      new Date(2026, 11, 16 - daysAgo, hour).toISOString()
    const words = (view: RightToWorkView | null) => waitingCheckWords(view, now)
    expect(words({ ...shareCodeWaiting, submittedAt: sent(1, 23) })).toBe(
      'Share code, 1 day',
    )
    expect(words({ ...passportWaiting, submittedAt: sent(2, 9) })).toBe(
      'Passport, 2 days',
    )
    expect(words({ ...passportWaiting, submittedAt: sent(0, 1) })).toBe(
      'Passport, today',
    )
    expect(words(passportWaiting)).toBe('Passport')
  })

  it('never says the days of the first check for one that renews it', () => {
    expect(
      waitingCheckWords({
        ...renewal('MANUAL_PASSPORT'),
        submittedAt: '2026-01-01T09:00:00.000Z',
      }),
    ).toBe('Passport, renewal')
  })

  it('says nothing for someone who does not wait', () => {
    expect(waitingCheckWords(null)).toBeNull()
    expect(waitingCheckWords(check({ status: 'VERIFIED' }))).toBeNull()
  })
})

describe('recordQuestion', () => {
  const ask = (patch: Partial<Parameters<typeof recordQuestion>[0]> = {}) =>
    recordQuestion({
      method: 'MANUAL_PASSPORT',
      passed: true,
      expiresAt: null,
      standing: false,
      ...patch,
    })

  it('asks about the passport, never about a code', () => {
    for (const passed of [true, false]) {
      expect(ask({ passed })).toContain('passport')
    }
    expect(ask()).not.toMatch(/gov\.uk|code/)
  })

  it('asks whether the admin saw the passport before it is recorded as passed', () => {
    expect(ask()).toMatch(/seen/)
  })

  it('says so when Failed takes a standing right away', () => {
    expect(ask({ passed: false, standing: true })).toContain('Verified tick')
    expect(ask({ passed: false, standing: false })).not.toContain('Verified tick')
  })

  it('gives the end date when there is one', () => {
    const expiresAt = new Date(2027, 2, 4, 23, 59, 59, 999).toISOString()
    expect(ask({ expiresAt })).toContain('4 Mar 2027')
    expect(ask({ method: 'SHARE_CODE', expiresAt })).toContain('4 Mar 2027')
  })

  it('keeps the share code questions about the code', () => {
    expect(ask({ method: 'SHARE_CODE' })).toContain('gov.uk shows no time limit')
    expect(ask({ method: 'SHARE_CODE', passed: false })).toContain('share code')
  })
})

describe('recordedMessage', () => {
  it('says what is still missing before the tick shows', () => {
    expect(recordedMessage({ passed: true, taxDetailsComplete: true })).toBe(
      'Recorded as passed.',
    )
    expect(recordedMessage({ passed: true, taxDetailsComplete: false })).toContain(
      'tax details',
    )
    expect(recordedMessage({ passed: false, taxDetailsComplete: false })).toBe(
      'Recorded as failed.',
    )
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

  it('gives it in the three parts gov.uk asks for', () => {
    expect(birthDateParts('1990-03-04T00:00:00.000Z')).toEqual([4, 3, 1990])
    expect(birthDateParts(null)).toBeNull()
    expect(birthDateParts('')).toBeNull()
    expect(birthDateParts('soon')).toBeNull()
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
    const field = 'field'
    expect(passedDates('2026-12-01', '', NOW)).toHaveProperty(field, 'endDate')
    expect(passedDates('2027-02-31', '', NOW)).toHaveProperty(field, 'endDate')
    // It is the end date that is missing.
    expect(passedDates('', '2027-02-01', NOW)).toHaveProperty(field, 'endDate')
    expect(passedDates('2027-03-04', '2027-03-05', NOW)).toHaveProperty(
      field,
      'recheckDate',
    )
    expect(passedDates('2027-03-04', '2027-02-31', NOW)).toHaveProperty(
      field,
      'recheckDate',
    )
  })
})

describe('rightToWorkErrorMessage', () => {
  it('puts the API codes in plain words and passes anything else through', () => {
    for (const code of [
      'RIGHT_TO_WORK_NOT_SUBMITTED',
      'RIGHT_TO_WORK_SHARE_CODE_WAITING',
      'RIGHT_TO_WORK_METHOD_INVALID',
    ]) {
      expect(rightToWorkErrorMessage(code)).not.toContain(code)
    }
    expect(rightToWorkErrorMessage('RIGHT_TO_WORK_SHARE_CODE_WAITING')).toContain('share code')
    expect(rightToWorkErrorMessage('Network down')).toBe('Network down')
  })
})

describe('waitingCheck', () => {
  it('is the check that waits now, and says what the worker did', () => {
    expect(waitingCheck(shareCodeWaiting)?.asked).toBe('Sent a share code')
    expect(waitingCheck(passportWaiting)?.asked).toBe('Asked for a passport check')
    expect(waitingCheck(renewal('SHARE_CODE'))?.askedAgain).toBe(
      'Sent a new share code',
    )
  })

  it('is null when nothing waits', () => {
    expect(waitingCheck(null)).toBeNull()
    expect(
      waitingCheck(check({ status: 'VERIFIED', method: 'SHARE_CODE' })),
    ).toBeNull()
  })
})

describe('waitingSince', () => {
  const now = NOW.getTime()
  const sent = (submittedAt: Date) =>
    waitingSince({ ...shareCodeWaiting, submittedAt: submittedAt.toISOString() }, now)

  it('counts the days once there is one', () => {
    expect(sent(new Date(2026, 11, 15, 9))).toBe('1 day waiting')
    expect(sent(new Date(2026, 11, 12, 9))).toBe('4 days waiting')
    expect(sent(new Date(2026, 11, 16, 9))).toBe('Sent today')
  })

  it('has no days for a renewal, as the API does not date it', () => {
    expect(waitingSince(renewal('SHARE_CODE'), now)).toBe('New check')
  })

  it('says nothing when nothing waits, or when it is not known', () => {
    expect(waitingSince(null, now)).toBe('')
    expect(
      waitingSince({ ...shareCodeWaiting, submittedAt: null }, now),
    ).toBe('')
  })
})
