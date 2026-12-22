import { describe, expect, it } from 'vitest'

import { ADMIN_MCP_TOOLS } from '@/server/mcp/tools'

import type { WaitingCall } from './chat'
import { argRows, changeWords, lookupWords, TOOL_NAMES } from './toolWords'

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
    expect(lookupWords('get_user')).toBe('Read a person’s account')
    expect(lookupWords('brand_new_tool')).toBe('brand_new_tool')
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
      danger: true,
    })
  })
})

describe('argRows: every argument, in words', () => {
  it('names each one and says yes and no', () => {
    expect(
      argRows({ userId: 'u1', passed: true, emailVerified: false, endsOn: '2027-01-31' }),
    ).toEqual([
      { label: 'User id', value: 'u1' },
      { label: 'Passed', value: 'Yes' },
      { label: 'Email verified', value: 'No' },
      { label: 'Ends on', value: '2027-01-31' },
    ])
  })

  it('puts a code in words, and shows what people will read exactly as it is', () => {
    expect(argRows({ method: 'MANUAL_PASSPORT', title: 'SALE', id: '6b2af8d9' })).toEqual([
      { label: 'Method', value: 'Manual passport' },
      { label: 'Title', value: 'SALE' },
      { label: 'Id', value: '6b2af8d9' },
    ])
  })

  it('opens up lists and groups, and never hides an empty value', () => {
    expect(
      argRows({
        paymentMethods: ['CASH', 'CARD'],
        budget: { amount: 40, currency: 'GBP' },
        name: '',
        unit: null,
      }),
    ).toEqual([
      { label: 'Payment methods', value: 'CASH, CARD' },
      { label: 'Budget', value: 'amount 40, currency GBP' },
      { label: 'Name', value: '(empty)' },
      { label: 'Unit', value: '(empty)' },
    ])
  })
})
