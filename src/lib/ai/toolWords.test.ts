import { describe, expect, it } from 'vitest'

import type { WaitingCall } from './chat'
import {
  argRows,
  askedWords,
  changeWords,
  lookupWords,
  TOOL_NAMES,
} from './toolWords'

/** The API's tools, as `src/services/adminMcp/tools.ts` in SlashieApp/apollo has them. */
const READS = [
  'ops_summary',
  'list_tasks',
  'get_task',
  'list_task_categories',
  'list_users',
  'get_user',
  'get_worker_history',
  'list_reports',
  'feedback_summary',
  'list_feedback',
  'feedback_draft_reply',
  'task_analytics',
  'user_analytics',
  'wiki_list_files',
  'wiki_search_files',
  'wiki_read_file',
  'delete_plan',
]
const WRITES = [
  'update_task',
  'set_task_suspended',
  'update_user',
  'set_user_disabled',
  'set_worker_pro',
  'end_worker_pro',
  'record_right_to_work',
  'update_report_status',
  'update_feedback_status',
  'delete_for_good',
  'send_announcement',
]

function card(name: string, args: Record<string, unknown>): WaitingCall {
  return {
    call: { id: 'c1', name, args },
    title: 'The tool’s own title',
    danger: true,
    targets: [],
  }
}

describe('words for the tools', () => {
  it('has words for every tool the agent is given', () => {
    expect([...TOOL_NAMES.lookups].sort()).toEqual([...READS].sort())
    expect([...TOOL_NAMES.changes].sort()).toEqual([...WRITES].sort())
  })

  it('says what was looked at, and shows a new tool’s name until it has words', () => {
    expect(lookupWords({ name: 'get_user', args: { id: 'u1' } })).toBe(
      'Read a person’s account',
    )
    expect(lookupWords({ name: 'brand_new_tool', args: {} })).toBe('brand_new_tool')
  })

  it('says when one report or one message was read', () => {
    expect(lookupWords({ name: 'list_reports', args: {} })).toBe('Searched the reports')
    expect(lookupWords({ name: 'list_reports', args: { id: 'r1' } })).toBe('Read a report')
    expect(lookupWords({ name: 'list_feedback', args: { status: 'OPEN' } })).toBe(
      'Searched the feedback',
    )
    expect(lookupWords({ name: 'list_feedback', args: { id: 'f1' } })).toBe(
      'Read a feedback message',
    )
  })

  it.each([
    ['set_user_disabled', { disabled: true }, 'Disable this account', true],
    ['set_user_disabled', { disabled: false }, 'Let this account back in', false],
    ['set_task_suspended', { suspended: true }, 'Suspend this task', true],
    ['set_task_suspended', { suspended: false }, 'Lift the suspension on this task', false],
    ['record_right_to_work', { passed: true }, 'Record the right to work check as Passed', false],
    ['record_right_to_work', { passed: false }, 'Record the right to work check as Failed', true],
    ['update_report_status', { status: 'ACTIONED' }, 'Mark this report as Resolved', true],
    ['send_announcement', { dryRun: false }, 'Send this announcement now', true],
  ])('says which way %s %o goes', (name, args, title, danger) => {
    expect(changeWords(card(name, args))).toMatchObject({ title, danger })
  })

  it('treats an announcement as a try-out unless it says to send', () => {
    for (const args of [{}, { dryRun: true }]) {
      const words = changeWords(card('send_announcement', args))
      expect(words).toMatchObject({
        title: 'Try this announcement out. Nothing is sent',
        danger: false,
      })
      expect(words.because).toBeUndefined()
    }
  })

  it.each([
    ['set_user_disabled', { disabled: true }, 'suspends every task they posted'],
    ['set_task_suspended', { suspended: true }, 'leaves search'],
    ['record_right_to_work', { passed: true }, 'once their tax details are on file'],
    ['record_right_to_work', { passed: false }, 'loses the tick'],
    ['set_worker_pro', {}, 'already pays keeps paying'],
    ['end_worker_pro', {}, 'back to Free'],
    ['send_announcement', { dryRun: false }, 'cannot be taken back'],
    ['delete_for_good', {}, 'cannot be undone'],
  ])('says what comes of %s %o', (name, args, words) => {
    expect(changeWords(card(name, args)).because).toContain(words)
  })

  it('falls back to the tool’s own title', () => {
    expect(changeWords(card('brand_new_tool', {}))).toEqual({
      title: 'The tool’s own title',
      done: 'The tool’s own title',
      danger: true,
    })
  })
})

describe('askedWords: what a look-up asked for', () => {
  it.each([
    ['list_users', { isWorker: true, rightToWorkWaiting: true }, 'worker: yes, waiting for a check: yes'],
    ['list_reports', { targetType: 'USER', status: 'ACTIONED' }, 'kind: person, status: resolved'],
    ['list_feedback', { category: 'FEATURE_REQUEST', status: 'ALL' }, 'category: feature request, status: all'],
    ['list_tasks', { search: 'IKEA', category: 'Removals', status: 'OPEN' }, 'search: IKEA, category: Removals, status: open'],
    ['list_reports', { id: '64f1a2b3c4d5e6f708192a3b' }, 'id: 64f1a2b3c4d5e6f708192a3b'],
    ['ops_summary', { range: 'LAST_7_DAYS' }, 'period: last 7 days'],
    ['wiki_list_files', { repo: 'marketing', folder: '01-Product' }, 'repo: marketing, folder: 01-Product'],
    ['wiki_search_files', { query: 'Task Lifecycle' }, 'words: Task Lifecycle'],
    ['wiki_read_file', { path: 'Home.md', repo: 'wiki' }, 'page: Home.md, repo: wiki'],
    ['list_users', { first: 25, after: 'abc' }, '25 at most, the next page'],
    // What the model made up is shown as it came.
    ['list_reports', { status: 'FOO', targetType: 7 }, 'status: FOO, kind: 7'],
    ['feedback_summary', {}, ''],
  ])('%s %o', (name, args, words) => {
    expect(askedWords({ name, args })).toBe(words)
  })
})

describe('argRows: every argument, in words', () => {
  const rows = (name: string, args: Record<string, unknown>) =>
    argRows({ name, args }).map(({ label, value }) => `${label}: ${value}`)

  it('names each one and says yes and no', () => {
    expect(
      rows('update_user', {
        userId: 'u1',
        passed: true,
        emailVerified: false,
        endsOn: '2027-01-31',
      }),
    ).toEqual([
      'User id: u1',
      'Passed: Yes',
      'Email verified: No',
      'Ends on: 2027-01-31',
    ])
  })

  it('puts a code in words, and shows what people will read exactly as it is', () => {
    expect(rows('record_right_to_work', { method: 'MANUAL_PASSPORT' })).toEqual([
      'Method: Manual passport',
    ])
    expect(
      rows('update_task', { id: '6b2af8d9', title: 'SALE', description: 'ALL', status: 'OPEN' }),
    ).toEqual(['Id: 6b2af8d9', 'Title: SALE', 'Description: ALL', 'Status: Open'])
  })

  it.each([
    ['update_report_status', 'ACTIONED', 'Status: Resolved'],
    ['update_feedback_status', 'REPLIED', 'Status: Replied'],
    ['update_report_status', 'BRAND_NEW', 'Status: Brand new'],
  ])('says the status of %s as the inbox does', (name, status, row) => {
    expect(rows(name, { status })).toEqual([row])
  })

  it('opens up lists and groups, and never hides an empty value', () => {
    expect(
      rows('update_task', {
        paymentMethods: ['CASH', 'BANK_TRANSFER'],
        categories: ['Plumbing', 'Handyman'],
        budget: { amount: 40, currency: 'GBP', unit: 'TOTAL', customUnit: '' },
        name: '',
        unit: null,
      }),
    ).toEqual([
      'Payment methods: Cash, Bank transfer',
      'Categories: Plumbing, Handyman',
      'Budget: amount 40, currency GBP, unit Fixed price, custom unit (empty)',
      'Name: (empty)',
      'Unit: (empty)',
    ])
  })

  // The model writes the arguments. The API refuses a wrong one, after the card.
  it('shows what is no code as it is', () => {
    expect(
      rows('update_task', { paymentMethods: 'CASH', status: 5, categories: [] }),
    ).toEqual(['Payment methods: Cash', 'Status: 5', 'Categories: (empty)'])
    expect(rows('update_task', { paymentMethods: ['CASH', 'GOLD'] })).toEqual([
      'Payment methods: CASH, GOLD',
    ])
  })
})
