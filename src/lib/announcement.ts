/**
 * Announcements (BE-69): a Slashie message with a push, sent to chosen people
 * and/or cohorts through `adminSendSystemFlash`. There is no send-to-everyone:
 * an empty audience is rejected here and by the API.
 *
 * Sending is two steps. A dry run returns how many people match, then the
 * real send is offered only while what is typed still matches that check.
 */

import type { FormProblem } from '@/lib/useFormValues'

export const ANNOUNCEMENT_TITLE_MAX = 120
export const ANNOUNCEMENT_BODY_MAX = 500
/** API cap on people named one by one (`ADMIN_FLASH_MAX_USER_IDS`). */
export const ANNOUNCEMENT_USER_IDS_MAX = 200

export type AnnouncementCohortKey = 'founding_workers' | 'geo_watford_bushey'

export const ANNOUNCEMENT_COHORTS: {
  key: AnnouncementCohortKey
  label: string
}[] = [
  { key: 'founding_workers', label: 'Founding workers' },
  { key: 'geo_watford_bushey', label: 'Watford and Bushey' },
]

/** Someone it goes to, picked by name. */
export type Recipient = {
  id: string
  /** Null until it is looked up, and when there is no such account. */
  name: string | null
  email?: string
}

export type AnnouncementFormValues = {
  title: string
  body: string
  imageUrl: string
  people: Recipient[]
  /** Ids that were pasted, beside the people who were picked. */
  userIdsText: string
  cohortKeys: AnnouncementCohortKey[]
}

export const ANNOUNCEMENT_DEFAULTS: AnnouncementFormValues = {
  title: '',
  body: '',
  imageUrl: '',
  people: [],
  userIdsText: '',
  cohortKeys: [],
}

/** What the form starts with. A link can say who it is for (`?to=<user id>`). */
export function announcementFor(to: string): AnnouncementFormValues {
  const ids = parseUserIds(to)
  if (ids.length !== 1) return { ...ANNOUNCEMENT_DEFAULTS, userIdsText: to }
  return { ...ANNOUNCEMENT_DEFAULTS, people: [{ id: ids[0], name: null }] }
}

/** What someone who was picked is called. Two of one name have their email too. */
export function recipientWords(
  person: Recipient,
  people: readonly Recipient[],
): string {
  if (!person.name) return person.id
  const isShared = people.some(
    (other) => other.id !== person.id && other.name === person.name,
  )
  return isShared && person.email
    ? `${person.name}, ${person.email}`
    : person.name
}

export type AnnouncementDraft = {
  title: string
  body: string
  imageUrl: string
  userIds: string[]
  cohortKeys: AnnouncementCohortKey[]
}

/** In the order they have on the page. `audience` is everyone it goes to. */
const ANNOUNCEMENT_FIELDS = [
  'audience',
  'userIdsText',
  'title',
  'body',
  'imageUrl',
] as const

export type AnnouncementField = (typeof ANNOUNCEMENT_FIELDS)[number]

export type AnnouncementErrors = Partial<Record<AnnouncementField, string>>

export type AnnouncementParseResult =
  | { ok: true; draft: AnnouncementDraft }
  | { ok: false; errors: AnnouncementErrors }

/** The one to put right first. */
export function firstProblem(errors: AnnouncementErrors): FormProblem | null {
  const field = ANNOUNCEMENT_FIELDS.find((name) => errors[name])
  return field ? { text: errors[field] ?? '', field } : null
}

/** The API only accepts https images (`INVALID_FLASH_URL` otherwise). */
export function isHttpsUrl(value: string): boolean {
  try {
    return new URL(value.trim()).protocol === 'https:'
  } catch {
    return false
  }
}

/** One id per line or comma-separated. Blanks and repeats are dropped. */
export function parseUserIds(text: string): string[] {
  const seen = new Set<string>()
  const ids: string[] = []
  for (const part of text.split(/[\s,]+/)) {
    const id = part.trim()
    if (!id || seen.has(id)) continue
    seen.add(id)
    ids.push(id)
  }
  return ids
}

export function parseAnnouncement(
  values: AnnouncementFormValues,
): AnnouncementParseResult {
  const title = values.title.trim()
  const body = values.body.trim()
  const imageUrl = values.imageUrl.trim()
  const picked = values.people.map((person) => person.id)
  const userIds = parseUserIds([...picked, values.userIdsText].join('\n'))
  const cohortKeys = [...values.cohortKeys]
  const errors: AnnouncementErrors = {}

  if (!title) errors.title = 'Enter a title.'
  else if (title.length > ANNOUNCEMENT_TITLE_MAX) {
    errors.title = `Keep the title to ${ANNOUNCEMENT_TITLE_MAX} characters or fewer.`
  }
  if (!body) errors.body = 'Enter a message.'
  else if (body.length > ANNOUNCEMENT_BODY_MAX) {
    errors.body = `Keep the message to ${ANNOUNCEMENT_BODY_MAX} characters or fewer.`
  }
  if (imageUrl && !isHttpsUrl(imageUrl)) {
    errors.imageUrl = 'Enter an image address that starts with https://.'
  }
  if (userIds.length > ANNOUNCEMENT_USER_IDS_MAX) {
    errors.userIdsText = `Enter ${ANNOUNCEMENT_USER_IDS_MAX} user IDs or fewer.`
  }
  if (userIds.length === 0 && cohortKeys.length === 0) {
    errors.audience =
      'Choose at least one person or cohort. There is no send-to-everyone.'
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors }
  return { ok: true, draft: { title, body, imageUrl, userIds, cohortKeys } }
}

/**
 * Identifies what a recipient check was run for. The order of ids and cohorts
 * does not matter; any other change means the check must be run again.
 */
export function announcementKey(draft: AnnouncementDraft): string {
  return JSON.stringify({
    title: draft.title,
    body: draft.body,
    imageUrl: draft.imageUrl,
    userIds: [...draft.userIds].sort(),
    cohortKeys: [...draft.cohortKeys].sort(),
  })
}

export type AnnouncementInput = {
  title: string
  body: string
  imageUrl: string | null
  userIds: string[]
  cohortKeys: AnnouncementCohortKey[]
  dryRun: boolean
}

/** Variables for `adminSendSystemFlash`. `dryRun: true` sends nothing. */
export function toAnnouncementInput(
  draft: AnnouncementDraft,
  dryRun: boolean,
): AnnouncementInput {
  return {
    title: draft.title,
    body: draft.body,
    imageUrl: draft.imageUrl || null,
    userIds: draft.userIds,
    cohortKeys: draft.cohortKeys,
    dryRun,
  }
}

export type RecipientCheck = {
  /** `announcementKey` of the draft that was checked. */
  key: string
  recipientCount: number
  auditId: string
}

/** The check still describes what is typed, so its count can be trusted. */
export function checkMatches(
  check: RecipientCheck | null,
  draft: AnnouncementDraft | null,
): check is RecipientCheck {
  return Boolean(check && draft && check.key === announcementKey(draft))
}

/** Send is offered only after a matching check that found someone. */
export function canSendAnnouncement(
  check: RecipientCheck | null,
  draft: AnnouncementDraft | null,
): boolean {
  return checkMatches(check, draft) && check.recipientCount > 0
}

export function peopleCount(count: number): string {
  return count === 1 ? '1 person' : `${count.toLocaleString('en-GB')} people`
}

/** The question asked before the real send. */
export function sendQuestion(count: number): string {
  return `Send to ${peopleCount(count)}? It goes out straight away with a push and cannot be taken back.`
}

/** What the last check says about what is typed now. Null before there is one. */
export function checkLine(
  check: RecipientCheck | null,
  draft: AnnouncementDraft | null,
): { tone: 'ok' | 'warn'; text: string; auditId?: string } | null {
  if (!check) return null
  if (!checkMatches(check, draft)) {
    return {
      tone: 'warn',
      text: 'The announcement changed since the last check. Check recipients again.',
    }
  }
  const { recipientCount, auditId } = check
  if (recipientCount <= 0) {
    return {
      tone: 'warn',
      text: 'No one matches that audience. There is no one to send this to.',
      auditId,
    }
  }
  return {
    tone: 'ok',
    text: `${peopleCount(recipientCount)} will receive this.`,
    auditId,
  }
}

const API_ERRORS: Record<string, string> = {
  FLASH_TITLE_REQUIRED: 'The API did not accept that title.',
  FLASH_BODY_REQUIRED: 'The API did not accept that message.',
  INVALID_FLASH_URL: 'The API did not accept that image address. It must start with https://.',
  FLASH_TARGET_REQUIRED:
    'Choose at least one person or cohort. There is no send-to-everyone.',
  FLASH_USER_IDS_CAP: `Enter ${ANNOUNCEMENT_USER_IDS_MAX} user IDs or fewer.`,
  FLASH_RECIPIENT_CAP:
    'That audience is over the limit of 1,000 people for one announcement.',
  INVALID_ID: 'One or more of those is not a user ID.',
  USER_NOT_FOUND: 'One or more of those user IDs does not match an account.',
  UNKNOWN_COHORT_KEY: 'The API does not know one of those cohorts.',
  ADMIN_FLASH_RATE_LIMITED:
    'Too many checks or sends in the last hour. Try again later.',
  UNAUTHENTICATED: 'Your session has ended. Sign in again.',
}

/** Plain words for the API's announcement error codes; other messages pass through. */
export function announcementErrorMessage(message: string): string {
  return API_ERRORS[message.trim()] ?? message
}

/**
 * Refused before anything was sent. Any other error can come from halfway, as
 * the API sends to one person after another: then some of them have it already.
 */
export function isRefusal(message: string): boolean {
  return Object.hasOwn(API_ERRORS, message.trim())
}

/** What to say of a send that was not refused, and that no one can be sure of. */
export function unsureSendMessage(message: string, answered: boolean): string {
  return answered
    ? 'The send broke off. Some people may have it already, so check before sending again.'
    : `The send could not be confirmed (${message}). It may or may not have gone out, so check before sending again.`
}

const API_ERROR_FIELDS: Partial<Record<string, AnnouncementField>> = {
  FLASH_TITLE_REQUIRED: 'title',
  FLASH_BODY_REQUIRED: 'body',
  INVALID_FLASH_URL: 'imageUrl',
  FLASH_TARGET_REQUIRED: 'audience',
  FLASH_USER_IDS_CAP: 'userIdsText',
  INVALID_ID: 'userIdsText',
  USER_NOT_FOUND: 'userIdsText',
}

/** What the API would not take, and the field it is about. */
export function announcementProblem(
  message: string,
  values: Pick<AnnouncementFormValues, 'userIdsText'>,
): FormProblem {
  const field = API_ERROR_FIELDS[message.trim()] ?? null
  // With nothing pasted it is about someone in a link, and that has no field.
  const isPasted = values.userIdsText.trim() !== ''
  return {
    text: announcementErrorMessage(message),
    field: field === 'userIdsText' && !isPasted ? null : field,
  }
}
