import { describe, expect, it } from 'vitest'

import {
  firstName,
  parsePersonTab,
  personPath,
  personTabs,
  quoteState,
  ratingWords,
  reviewAuthor,
} from './person'

describe('the tabs of a person', () => {
  it('has quotes and reviews for a worker only', () => {
    expect(personTabs(true).map((tab) => tab.value)).toEqual([
      'tasks',
      'quotes',
      'reviews',
      'reports',
      'activity',
    ])
    expect(personTabs(false).map((tab) => tab.value)).toEqual([
      'tasks',
      'reports',
      'activity',
    ])
  })

  it('opens the one in the address, and the first when there is none like it', () => {
    expect(parsePersonTab('reviews', true)).toBe('reviews')
    expect(parsePersonTab('reviews', false)).toBe('tasks')
    expect(parsePersonTab('nonsense', true)).toBe('tasks')
    expect(parsePersonTab(null, true)).toBe('tasks')
  })

  it('leaves the first tab out of the address', () => {
    expect(personPath('u1')).toBe('/users/u1')
    expect(personPath('u1', 'tasks')).toBe('/users/u1')
    expect(personPath('u1', 'reports')).toBe('/users/u1?tab=reports')
  })
})

describe('what a person is called', () => {
  it('is the first word of a name, and all of an email address', () => {
    expect(firstName({ profile: { name: ' Wren  Example ' } })).toBe('Wren')
    expect(firstName({ email: 'wren@example.com' })).toBe('wren@example.com')
  })

  it('is as the website shows it beside a review', () => {
    expect(
      reviewAuthor({ authorFirstName: 'Mika', authorLastInitial: 'E' }),
    ).toBe('Mika E')
    expect(reviewAuthor({ authorFirstName: 'Mika' })).toBe('Mika')
    expect(reviewAuthor({ authorFirstName: null })).toBe('No name')
  })
})

describe('ratingWords', () => {
  it('has one decimal at most, and counts the reviews', () => {
    expect(ratingWords({ average: 4.75, count: 12 })).toBe(
      '4.8 from 12 reviews',
    )
    expect(ratingWords({ average: 5, count: 1 })).toBe('5 from 1 review')
  })

  it('says so when there are none', () => {
    expect(ratingWords({ average: null, count: 0 })).toBe('No reviews yet')
    expect(ratingWords(null)).toBe('No reviews yet')
  })
})

describe('quoteState', () => {
  it('waits while the task still takes quotes', () => {
    expect(quoteState('PENDING', 'OPEN').words).toBe('Waiting')
    expect(quoteState('ACCEPTED', 'AWARDED').words).toBe('Accepted')
  })

  it('is closed once someone else is booked or the task is cancelled', () => {
    expect(quoteState('PENDING', 'AWARDED').words).toBe('Closed')
    expect(quoteState('PENDING', 'CANCELLED').words).toBe('Closed')
  })

  it('keeps the other states, and reads a new one as words', () => {
    expect(quoteState('WITHDRAWN', 'OPEN').words).toBe('Withdrawn')
    expect(quoteState('EXPIRED', 'OPEN').words).toBe('Expired')
    expect(quoteState('CLOSED', 'OPEN').words).toBe('Closed')
    expect(quoteState('ON_HOLD', 'OPEN')).toEqual({
      words: 'On hold',
      tone: 'plain',
    })
  })
})
