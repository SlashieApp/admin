import { describe, expect, it } from 'vitest'

import { ADMIN_MCP_TOOLS } from '@/server/mcp/tools'

import type { WaitingCall } from './chat'
import {
  answerWords,
  argRows,
  askedWords,
  changeWords,
  lookupWords,
  TOOL_NAMES,
} from './toolWords'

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
    const reads = ADMIN_MCP_TOOLS.filter((tool) => tool.annotations.readOnlyHint)
    const changes = ADMIN_MCP_TOOLS.filter((tool) => !tool.annotations.readOnlyHint)
    expect([...TOOL_NAMES.lookups].sort()).toEqual(reads.map((tool) => tool.name).sort())
    expect([...TOOL_NAMES.changes].sort()).toEqual(changes.map((tool) => tool.name).sort())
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

describe('what came of it, in words', () => {
  it('is said for every look-up, also when there is nothing in the answer', () => {
    for (const name of TOOL_NAMES.lookups) {
      expect(answerWords(name, {}), name).toBeTruthy()
      expect(answerWords(name, undefined), name).toBeTruthy()
    }
    expect(answerWords('brand_new_tool', { items: [] })).toBeUndefined()
  })

  it.each([
    ['list_users', { items: [1, 2, 3], nextCursor: null }, '3 people'],
    ['list_tasks', { items: [1], nextCursor: 't1' }, '1 task, and there are more'],
    ['list_reports', { items: [] }, 'No reports'],
    [
      'list_reports',
      { id: 'r1', items: [{ targetLabel: 'Fix a tap', reason: 'SCAM', reporterEmail: 'mika@example.com' }] },
      'Fix a tap, reported as “Scam” by mika@example.com',
    ],
    ['list_reports', { id: 'r9', items: [] }, 'Nothing with this id'],
    [
      'list_feedback',
      { id: 'f1', items: [{ name: 'Wren Example', message: 'The map does not load.' }] },
      'Wren Example: “The map does not load.”',
    ],
    ['list_feedback', { id: 'f9', items: [] }, 'Nothing with this id'],
    ['list_task_categories', { categories: ['a'] }, '1 category'],
    ['get_task', { dossier: { task: { title: 'Fix a tap' } } }, 'Fix a tap'],
    [
      'get_worker_history',
      { quotesSentCount: 12, completedJobsCount: 1, reviewsCount: 0 },
      '12 quotes, 1 finished job, 0 reviews',
    ],
    ['feedback_summary', { summary: { open: 3, total: 23 } }, '3 open, of 23 messages'],
    ['ops_summary', { range: 'LAST_30_DAYS', product: { configured: true } }, 'Last 30 days'],
    [
      'ops_summary',
      { range: 'THIS_MONTH', opsError: 'x', product: { configured: false } },
      'This month, without Slashie’s own and the website’s numbers',
    ],
    ['task_analytics', { configured: true, counts: [{ count: 3 }, { count: 4 }] }, '7 events'],
    [
      'user_analytics',
      { configured: true, error: 'x', counts: [] },
      'Nothing. The analytics could not be read',
    ],
    ['delete_plan', { plan: { counts: { users: 1, savedWorkers: 2, tasks: 0 } } }, '1 user, 2 saved workers'],
  ])('%s %o', (name, answer, words) => {
    expect(answerWords(name, answer)).toBe(words)
  })

  it('passes on what a change says, but not how an assistant would send', () => {
    expect(answerWords('end_worker_pro', { message: 'Slashie Pro ended.' })).toBe(
      'Slashie Pro ended.',
    )
    expect(answerWords('update_task', { task: {} })).toBeUndefined()
    const tried = { sent: false, recipientCount: 12, message: 'Call again with dryRun: false.' }
    expect(answerWords('send_announcement', tried)).toBe(
      'Nothing was sent. 12 people would get it.',
    )
    expect(answerWords('send_announcement', { sent: true, recipientCount: 1 })).toBe(
      'Sent to 1 person.',
    )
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
