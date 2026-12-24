import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import {
  ANNOUNCEMENT_BODY_MAX,
  ANNOUNCEMENT_COHORTS,
  ANNOUNCEMENT_DEFAULTS,
  ANNOUNCEMENT_TITLE_MAX,
  ANNOUNCEMENT_USER_IDS_MAX,
  announcementErrorMessage,
  announcementFor,
  announcementKey,
  announcementProblem,
  canSendAnnouncement,
  checkLine,
  checkMatches,
  firstProblem,
  isRefusal,
  parseAnnouncement,
  parseUserIds,
  peopleCount,
  recipientWords,
  sendQuestion,
  toAnnouncementInput,
  unsureSendMessage,
  type AnnouncementDraft,
  type AnnouncementFormValues,
} from './announcement'

function values(over: Partial<AnnouncementFormValues> = {}): AnnouncementFormValues {
  return {
    ...ANNOUNCEMENT_DEFAULTS,
    title: 'Hello',
    body: 'A short note.',
    userIdsText: 'u1',
    ...over,
  }
}

function draftOf(over: Partial<AnnouncementFormValues> = {}): AnnouncementDraft {
  const parsed = parseAnnouncement(values(over))
  if (!parsed.ok) throw new Error('expected a valid draft')
  return parsed.draft
}

describe('cohorts', () => {
  // A cohort added to the API must be added to the page too, by name.
  it('lists every AdminCohortKey in schema/admin.graphql', () => {
    const sdl = readFileSync(
      new URL('../../schema/admin.graphql', import.meta.url),
      'utf8',
    )
    const block = /enum AdminCohortKey \{([^}]*)\}/.exec(sdl)?.[1] ?? ''
    const keys = block.split(/\s+/).filter(Boolean)
    expect(keys.length).toBeGreaterThan(0)
    expect(ANNOUNCEMENT_COHORTS.map((cohort) => cohort.key).sort()).toEqual(
      [...keys].sort(),
    )
  })
})

describe('parseUserIds', () => {
  it('splits on lines, commas and spaces, dropping blanks and repeats', () => {
    expect(parseUserIds(' u1,u2\n\nu3  u1 ,, u2\r\nu4')).toEqual([
      'u1',
      'u2',
      'u3',
      'u4',
    ])
  })

  it('is empty for blank text', () => {
    expect(parseUserIds('  \n ,')).toEqual([])
  })
})

describe('who it starts with', () => {
  it('is no one, or the person a link names', () => {
    expect(announcementFor('')).toEqual(ANNOUNCEMENT_DEFAULTS)
    expect(announcementFor(' u1 ')).toEqual({
      ...ANNOUNCEMENT_DEFAULTS,
      people: [{ id: 'u1', name: null }],
    })
  })

  it('keeps several ids of a link as they came', () => {
    expect(announcementFor('u1,u2')).toEqual({
      ...ANNOUNCEMENT_DEFAULTS,
      userIdsText: 'u1,u2',
    })
  })
})

describe('someone who was picked', () => {
  const one = { id: 'u1', name: 'Person One', email: 'one@example.com' }
  const other = { id: 'u2', name: 'Person Two', email: 'two@example.com' }

  it('is called by their name, and by their id while that is not known', () => {
    expect(recipientWords(one, [one, other])).toBe('Person One')
    expect(recipientWords({ id: 'u3', name: null }, [one])).toBe('u3')
  })

  it('has the email too when two have the same name', () => {
    const namesake = { ...other, name: 'Person One' }
    expect(recipientWords(one, [one, namesake])).toBe(
      'Person One, one@example.com',
    )
    expect(recipientWords(namesake, [one, namesake])).toBe(
      'Person One, two@example.com',
    )
  })
})

describe('parseAnnouncement', () => {
  it('trims the copy and keeps the audience', () => {
    expect(
      parseAnnouncement(
        values({
          title: '  Hello ',
          body: ' A short note. ',
          imageUrl: ' https://example.com/a.png ',
          userIdsText: 'u1, u2',
          cohortKeys: ['founding_workers'],
        }),
      ),
    ).toEqual({
      ok: true,
      draft: {
        title: 'Hello',
        body: 'A short note.',
        imageUrl: 'https://example.com/a.png',
        userIds: ['u1', 'u2'],
        cohortKeys: ['founding_workers'],
      },
    })
  })

  it('accepts a cohort with no user ids, and user ids with no cohort', () => {
    expect(
      parseAnnouncement(values({ userIdsText: '', cohortKeys: ['geo_watford_bushey'] })).ok,
    ).toBe(true)
    expect(parseAnnouncement(values({ userIdsText: 'u1', cohortKeys: [] })).ok).toBe(true)
  })

  it('takes the people who were picked and the ids that were pasted, each once', () => {
    const people = [
      { id: 'u1', name: 'Person One' },
      { id: 'u2', name: null },
    ]
    expect(draftOf({ people, userIdsText: 'u2, u3' }).userIds).toEqual([
      'u1',
      'u2',
      'u3',
    ])
    expect(draftOf({ people, userIdsText: '' }).userIds).toEqual(['u1', 'u2'])
  })

  it('rejects an empty audience: there is no send-to-everyone', () => {
    const parsed = parseAnnouncement(values({ userIdsText: ' \n', cohortKeys: [] }))
    expect(parsed).toEqual({
      ok: false,
      errors: {
        audience: 'Choose at least one person or cohort. There is no send-to-everyone.',
      },
    })
  })

  it('needs a title and a message', () => {
    const parsed = parseAnnouncement(values({ title: '  ', body: '' }))
    expect(parsed).toEqual({
      ok: false,
      errors: { title: 'Enter a title.', body: 'Enter a message.' },
    })
  })

  it('holds the title and message to their limits', () => {
    expect(
      parseAnnouncement(
        values({
          title: 'a'.repeat(ANNOUNCEMENT_TITLE_MAX),
          body: 'b'.repeat(ANNOUNCEMENT_BODY_MAX),
        }),
      ).ok,
    ).toBe(true)
    const parsed = parseAnnouncement(
      values({
        title: 'a'.repeat(ANNOUNCEMENT_TITLE_MAX + 1),
        body: 'b'.repeat(ANNOUNCEMENT_BODY_MAX + 1),
      }),
    )
    expect(parsed.ok).toBe(false)
    if (!parsed.ok) {
      expect(Object.keys(parsed.errors).sort()).toEqual(['body', 'title'])
    }
  })

  it('only takes an https image address, as the API does', () => {
    for (const imageUrl of ['http://example.com/a.png', 'example.com/a.png', 'javascript:alert(1)']) {
      const parsed = parseAnnouncement(values({ imageUrl }))
      expect(parsed.ok).toBe(false)
      if (!parsed.ok) expect(Object.keys(parsed.errors)).toEqual(['imageUrl'])
    }
    expect(parseAnnouncement(values({ imageUrl: '' })).ok).toBe(true)
  })

  it('caps the people it names at the API limit, picked and pasted together', () => {
    const ids = (count: number) =>
      Array.from({ length: count }, (_, index) => `u${index}`).join('\n')
    expect(parseAnnouncement(values({ userIdsText: ids(ANNOUNCEMENT_USER_IDS_MAX) })).ok).toBe(true)
    const parsed = parseAnnouncement(
      values({ userIdsText: ids(ANNOUNCEMENT_USER_IDS_MAX + 1) }),
    )
    expect(parsed.ok).toBe(false)
    if (!parsed.ok) expect(Object.keys(parsed.errors)).toEqual(['userIdsText'])
    const oneMore = parseAnnouncement(
      values({
        people: [{ id: 'picked', name: 'Person One' }],
        userIdsText: ids(ANNOUNCEMENT_USER_IDS_MAX),
      }),
    )
    expect(oneMore.ok).toBe(false)
  })
})

describe('firstProblem', () => {
  it('is the first of them on the page, whatever order they were found in', () => {
    const parsed = parseAnnouncement(ANNOUNCEMENT_DEFAULTS)
    if (parsed.ok) throw new Error('expected errors')
    expect(Object.keys(parsed.errors)).toHaveLength(3)
    expect(firstProblem(parsed.errors)).toEqual({
      field: 'audience',
      text: parsed.errors.audience,
    })
    expect(firstProblem({ imageUrl: 'No.', body: 'Not this.' })).toEqual({
      field: 'body',
      text: 'Not this.',
    })
    expect(firstProblem({})).toBeNull()
  })
})

describe('announcementKey', () => {
  it('ignores the order of ids and cohorts', () => {
    const a = draftOf({
      userIdsText: 'u1 u2',
      cohortKeys: ['founding_workers', 'geo_watford_bushey'],
    })
    const b = draftOf({
      userIdsText: 'u2 u1',
      cohortKeys: ['geo_watford_bushey', 'founding_workers'],
    })
    expect(announcementKey(a)).toBe(announcementKey(b))
  })

  it('changes when the copy, image or audience changes', () => {
    const base = announcementKey(draftOf())
    expect(announcementKey(draftOf({ title: 'Hello!' }))).not.toBe(base)
    expect(announcementKey(draftOf({ body: 'Another note.' }))).not.toBe(base)
    expect(announcementKey(draftOf({ imageUrl: 'https://example.com/a.png' }))).not.toBe(base)
    expect(announcementKey(draftOf({ userIdsText: 'u1 u2' }))).not.toBe(base)
    expect(announcementKey(draftOf({ cohortKeys: ['founding_workers'] }))).not.toBe(base)
    const people = [{ id: 'u2', name: null }]
    expect(announcementKey(draftOf({ people }))).not.toBe(base)
  })

  it('stays when a name is looked up, or an id is both picked and pasted', () => {
    const base = announcementKey(draftOf())
    for (const name of [null, 'Person One']) {
      const people = [{ id: 'u1', name }]
      expect(announcementKey(draftOf({ people }))).toBe(base)
      expect(announcementKey(draftOf({ people, userIdsText: '' }))).toBe(base)
    }
  })
})

describe('toAnnouncementInput', () => {
  it('carries the dry-run flag and sends no image as null', () => {
    const draft = draftOf()
    expect(toAnnouncementInput(draft, true)).toEqual({
      title: 'Hello',
      body: 'A short note.',
      imageUrl: null,
      userIds: ['u1'],
      cohortKeys: [],
      dryRun: true,
    })
    expect(toAnnouncementInput(draft, false).dryRun).toBe(false)
    expect(
      toAnnouncementInput(draftOf({ imageUrl: 'https://example.com/a.png' }), true).imageUrl,
    ).toBe('https://example.com/a.png')
  })
})

describe('the recipient check gates Send', () => {
  const draft = draftOf()
  const check = (recipientCount: number, of: AnnouncementDraft = draft) => ({
    key: announcementKey(of),
    recipientCount,
    auditId: 'audit-1',
  })

  it('cannot send before a check, and there is nothing to say yet', () => {
    expect(canSendAnnouncement(null, draft)).toBe(false)
    expect(checkLine(null, draft)).toBeNull()
  })

  it('can send once the check matches and found someone', () => {
    expect(checkMatches(check(3), draft)).toBe(true)
    expect(canSendAnnouncement(check(3), draft)).toBe(true)
    expect(checkLine(check(3), draft)).toEqual({
      tone: 'ok',
      text: '3 people will receive this.',
      auditId: 'audit-1',
    })
    expect(checkLine(check(1), draft)?.text).toBe('1 person will receive this.')
  })

  it('cannot send when the check found no one', () => {
    expect(canSendAnnouncement(check(0), draft)).toBe(false)
    expect(checkLine(check(0), draft)).toEqual({
      tone: 'warn',
      text: 'No one matches that audience. There is no one to send this to.',
      auditId: 'audit-1',
    })
  })

  it('cannot send after anything changes, or while the form is invalid', () => {
    const stale = {
      tone: 'warn',
      text: 'The announcement changed since the last check. Check recipients again.',
    }
    const edited = draftOf({ title: 'Hello again' })
    expect(canSendAnnouncement(check(3), edited)).toBe(false)
    expect(checkLine(check(3), edited)).toEqual(stale)
    expect(canSendAnnouncement(check(3), null)).toBe(false)
    expect(checkLine(check(3), null)).toEqual(stale)
  })
})

describe('copy', () => {
  it('counts people', () => {
    expect(peopleCount(1)).toBe('1 person')
    expect(peopleCount(12)).toBe('12 people')
    expect(peopleCount(1000)).toBe('1,000 people')
  })

  it('asks before sending, with the count', () => {
    expect(sendQuestion(1)).toMatch(/^Send to 1 person\?/)
    expect(sendQuestion(42)).toMatch(/^Send to 42 people\?/)
  })

  it('puts the API error codes in plain words and passes others through', () => {
    expect(announcementErrorMessage('USER_NOT_FOUND')).toBe(
      'One or more of those user IDs does not match an account.',
    )
    expect(announcementErrorMessage('FLASH_RECIPIENT_CAP')).toMatch(/1,000 people/)
    expect(announcementErrorMessage('Network error')).toBe('Network error')
  })
})

describe('a send that fails', () => {
  it('sent nothing when the API refused it', () => {
    expect(isRefusal('ADMIN_FLASH_RATE_LIMITED')).toBe(true)
    expect(isRefusal(' USER_NOT_FOUND ')).toBe(true)
    expect(isRefusal('UNAUTHENTICATED')).toBe(true)
  })

  it('may have reached some when it broke off, whatever the error looks like', () => {
    for (const message of [
      'Something went wrong. Try again.',
      'THREAD_UPSERT_FAILED',
      'constructor',
      '',
    ]) {
      expect(isRefusal(message)).toBe(false)
    }
    expect(unsureSendMessage('Something went wrong. Try again.', true)).toBe(
      'The send broke off. Some people may have it already, so check before sending again.',
    )
  })

  it('says that it is not known when there was no answer', () => {
    expect(unsureSendMessage('Failed to fetch', false)).toBe(
      'The send could not be confirmed (Failed to fetch). It may or may not have gone out, so check before sending again.',
    )
  })
})

describe('what the API would not take', () => {
  const pasted = { userIdsText: 'u1' }

  it('is said at the field it is about', () => {
    for (const [code, field] of [
      ['FLASH_TITLE_REQUIRED', 'title'],
      ['FLASH_BODY_REQUIRED', 'body'],
      ['INVALID_FLASH_URL', 'imageUrl'],
      ['FLASH_TARGET_REQUIRED', 'audience'],
      ['FLASH_USER_IDS_CAP', 'userIdsText'],
      ['INVALID_ID', 'userIdsText'],
      ['USER_NOT_FOUND', 'userIdsText'],
    ]) {
      const problem = announcementProblem(code, pasted)
      expect(problem.field).toBe(field)
      expect(problem.text).not.toContain(code)
    }
  })

  it('is about no field when it is about the whole of it', () => {
    expect(announcementProblem('FLASH_RECIPIENT_CAP', pasted).field).toBeNull()
    expect(announcementProblem('Failed to fetch', pasted)).toEqual({
      text: 'Failed to fetch',
      field: null,
    })
    // Nothing was pasted, so there is no field with ids to look at.
    expect(
      announcementProblem('USER_NOT_FOUND', { userIdsText: '' }),
    ).toEqual({
      text: 'One or more of those user IDs does not match an account.',
      field: null,
    })
  })
})
