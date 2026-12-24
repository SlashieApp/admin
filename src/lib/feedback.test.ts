import { describe, expect, it } from 'vitest'

import {
  categoryLabel,
  FEEDBACK_CATEGORIES,
  FEEDBACK_STATUSES,
  feedbackFromApi,
  feedbackPreview,
  feedbackWords,
  type FeedbackRow,
  feedbackStatusLabel,
  parseFeedbackCategory,
  ratingLabel,
  submitterHref,
  submitterLabel,
  toAdminFeedbacksVariables,
} from './feedback'

function feedback(
  partial: Partial<FeedbackRow> & Pick<FeedbackRow, 'id'>,
): FeedbackRow {
  return {
    email: 'pat@example.com',
    category: 'GENERAL',
    message: 'The quote form is confusing.',
    status: 'OPEN',
    createdAt: '2026-09-18T12:00:00.000Z',
    ...partial,
  }
}

describe('parseFeedbackCategory', () => {
  it('is every category unless a link asks for one', () => {
    expect(parseFeedbackCategory(null)).toBeNull()
    expect(parseFeedbackCategory('SPAM')).toBeNull()
    expect(FEEDBACK_CATEGORIES.map(parseFeedbackCategory)).toEqual(
      FEEDBACK_CATEGORIES,
    )
  })
})

describe('toAdminFeedbacksVariables', () => {
  it('asks for every status and category unless one is chosen', () => {
    expect(
      toAdminFeedbacksVariables({ status: 'ALL', category: 'ALL' }),
    ).toEqual({ first: 100 })
  })

  it('passes status, category, and after when paging a filtered view', () => {
    expect(
      toAdminFeedbacksVariables({
        status: 'OPEN',
        category: 'BUG',
        after: 'cursor-1',
        first: 50,
      }),
    ).toEqual({
      first: 50,
      status: 'OPEN',
      category: 'BUG',
      after: 'cursor-1',
    })
  })
})

describe('labels and links', () => {
  it('names each status in plain words', () => {
    expect(FEEDBACK_STATUSES.map(feedbackStatusLabel)).toEqual([
      'Open',
      'Reviewed',
      'Replied',
      'Dismissed',
    ])
  })

  it('uses human category labels, not report reasons', () => {
    expect(categoryLabel('BUG')).toBe('Bug')
    expect(categoryLabel('FEATURE_REQUEST')).toBe('Feature request')
    expect(categoryLabel('RATING')).toBe('Rating')
    expect(categoryLabel('GENERAL')).toBe('General')
  })

  it('prefers name then email then user id for the submitter', () => {
    expect(
      submitterLabel(
        feedback({
          id: '1',
          name: 'Pat',
          email: 'pat@x.com',
          userId: 'u2',
        }),
      ),
    ).toBe('Pat')
    expect(submitterLabel(feedback({ id: '2', email: 'sam@x.com' }))).toBe(
      'sam@x.com',
    )
    expect(
      submitterLabel(
        feedback({ id: '3', email: '', userId: 'u4', name: null }),
      ),
    ).toBe('u4')
  })

  it('links signed-in submitters to the users dossier', () => {
    expect(submitterHref(feedback({ id: '1', userId: 'u9' }))).toBe(
      '/users/u9',
    )
    expect(submitterHref(feedback({ id: '2' }))).toBeNull()
  })

  it('renders optional 1–5 ratings and a message preview', () => {
    expect(ratingLabel(4)).toBe('4 of 5')
    expect(ratingLabel(null)).toBeNull()
    expect(ratingLabel(0)).toBeNull()
    expect(feedbackPreview('Short note')).toBe('Short note')
    expect(feedbackPreview('x'.repeat(160)).length).toBeLessThanOrEqual(121)
    expect(feedbackPreview('x'.repeat(160)).endsWith('…')).toBe(true)
  })

  it('says in one line who wrote, and how it starts', () => {
    const row = feedback({ id: '1', name: 'Pat Lee', message: 'x'.repeat(160) })
    expect(feedbackWords(row)).toMatch(/^Pat Lee: “x{119}…”$/)
  })
})

describe('feedbackFromApi', () => {
  it('maps BE-48 fields including pageUrl alias path', () => {
    const row = feedbackFromApi({
      id: 'f1',
      email: 'lee@x.com',
      name: 'Lee',
      category: 'BUG',
      rating: 2,
      message: 'Map pins overlap.',
      pageUrl: null,
      path: '/task/leaky-tap',
      status: 'OPEN',
      createdAt: '2026-09-18T12:00:00.000Z',
      userId: 'u1',
    })
    expect(row.pageUrl).toBe('/task/leaky-tap')
    expect(row.email).toBe('lee@x.com')
    expect(row.category).toBe('BUG')
    expect(row.rating).toBe(2)
  })
})
