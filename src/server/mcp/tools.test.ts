import { readFileSync } from 'node:fs'

import { print, type DocumentNode } from 'graphql'
import { describe, expect, it } from 'vitest'

import { toTaskListQueryVariables } from '@/lib/taskList'

import { ADMIN_MCP_TOOLS, callTool } from './tools'
import type { AdminMcpClient } from './types'

function fakeClient(results: Record<string, unknown> = {}) {
  const calls: { name: string; query: string; variables: unknown }[] = []
  /** Operations sent with no credential (`publicGraphql`). */
  const publicCalls: string[] = []
  const client: AdminMcpClient = {
    async graphql(document: DocumentNode, variables?: object) {
      const query = print(document)
      const name = /(?:query|mutation)\s+(\w+)/.exec(query)?.[1] ?? ''
      calls.push({ name, query, variables })
      if (name === 'AdminOpsSummary' && results.throwOps) {
        throw new Error('ops down')
      }
      return (results[name] ?? {}) as never
    },
    async publicGraphql(document: DocumentNode) {
      const name = /(?:query|mutation)\s+(\w+)/.exec(print(document))?.[1] ?? ''
      publicCalls.push(name)
      return (results[name] ?? {}) as never
    },
    async dashboardProduct(range) {
      return { configured: false, totals: [], dau: [], range }
    },
    async personAnalytics(input) {
      return { configured: false, events: [], counts: [], input }
    },
    async taskAnalytics(taskId) {
      return { configured: false, events: [], counts: [], taskId }
    },
  }
  return { client, calls, publicCalls }
}

function text(result: Record<string, unknown>): string {
  const content = result.content as Array<{ text: string }>
  return content[0]?.text ?? ''
}

describe('admin MCP tools', () => {
  it('names every panel control in the doc', () => {
    const doc = readFileSync(new URL('../../../docs/admin-mcp.md', import.meta.url), 'utf8')
    for (const tool of ADMIN_MCP_TOOLS) {
      expect(doc).toContain(tool.name)
    }
    expect(doc).toContain('/api/mcp')
    expect(doc).toContain('/ai-keys')
    expect(doc).toContain('Authorization: Bearer')
  })

  it('has no tool that makes, lists or revokes AI keys', () => {
    expect(ADMIN_MCP_TOOLS.filter((tool) => /key/i.test(tool.name))).toEqual([])
    const source = readFileSync(new URL('./tools.ts', import.meta.url), 'utf8')
    expect(source).not.toMatch(/AdminAiKeys|AdminCreateAiKey|AdminRevokeAiKey/)
  })

  it('reads the public category list without the key', async () => {
    const { client, calls, publicCalls } = fakeClient({
      PopularTaskCategories: { popularTaskCategories: ['Handy'] },
    })
    const result = await callTool(client, 'list_task_categories', {})
    expect(text(result)).toContain('Handy')
    expect(publicCalls).toEqual(['PopularTaskCategories'])
    expect(calls).toEqual([])
  })

  it('sends every other tool call with the key', async () => {
    const { client, calls, publicCalls } = fakeClient()
    await callTool(client, 'list_tasks', {})
    await callTool(client, 'list_users', {})
    expect(calls.map((call) => call.name)).toEqual(['AdminTasks', 'AdminUsers'])
    expect(publicCalls).toEqual([])
  })

  it('requires confirm on bans, suspensions, Pro changes, and a live announcement', () => {
    for (const name of [
      'set_task_suspended',
      'set_user_disabled',
      'set_worker_pro',
      'end_worker_pro',
      'record_right_to_work',
      'send_announcement',
    ]) {
      const tool = ADMIN_MCP_TOOLS.find((item) => item.name === name)
      expect(tool?.description).toContain('confirm: true')
      expect(JSON.stringify(tool?.inputSchema)).toContain('confirm')
    }
  })

  it('does not call Apollo when a ban is missing confirm', async () => {
    const { client, calls } = fakeClient()
    const result = await callTool(client, 'set_user_disabled', {
      id: 'user-1',
      disabled: true,
    })
    expect(result.isError).toBe(true)
    expect(text(result)).toContain('confirm: true')
    expect(calls).toEqual([])
  })

  it('edits only the fields of a user it is given, and an empty one clears', async () => {
    const { client, calls } = fakeClient({ AdminUpdateUser: { adminUpdateUser: { id: 'user-1' } } })
    await callTool(client, 'update_user', { id: 'user-1', name: '', contactNumber: ' ' })
    await callTool(client, 'update_user', { id: 'user-1', name: ' Alex ', emailVerified: true })
    expect(calls.map((call) => call.variables)).toEqual([
      { id: 'user-1', input: { name: '', contactNumber: '' } },
      { id: 'user-1', input: { name: 'Alex', emailVerified: true } },
    ])
  })

  it('does not take null for "clear it", and says what is missing', async () => {
    const { client, calls } = fakeClient()
    const wrong = await callTool(client, 'update_user', { id: 'user-1', name: null })
    const nothing = await callTool(client, 'update_user', { id: 'user-1' })
    expect(text(wrong)).toContain('name must be a string.')
    expect(text(nothing)).toContain('Provide a field to change.')
    expect(calls).toEqual([])
  })

  it('disables a user only after confirm, through adminSetUserDisabled', async () => {
    const { client, calls } = fakeClient({
      AdminSetUserDisabled: { adminSetUserDisabled: { id: 'user-1', disabled: true } },
    })
    const result = await callTool(client, 'set_user_disabled', {
      id: 'user-1',
      disabled: true,
      confirm: true,
    })
    expect(result.isError).toBe(false)
    expect(calls[0]).toMatchObject({
      name: 'AdminSetUserDisabled',
      variables: { id: 'user-1', disabled: true },
    })
    expect(text(result)).toContain('Account disabled')
  })

  it('rejects the deprecated hidden flag and sends only the fields given', async () => {
    const hidden = fakeClient()
    const refused = await callTool(hidden.client, 'update_task', {
      id: 'task-1',
      hidden: true,
    })
    expect(refused.isError).toBe(true)
    expect(text(refused)).toContain('hidden')
    expect(hidden.calls).toEqual([])

    const { client, calls } = fakeClient({
      AdminUpdateTask: { adminUpdateTask: { id: 'task-1', status: 'CANCELLED' } },
    })
    const result = await callTool(client, 'update_task', {
      id: 'task-1',
      status: 'CANCELLED',
    })
    expect(result.isError).toBe(false)
    expect(calls[0]?.name).toBe('AdminUpdateTask')
    expect(calls[0]?.variables).toEqual({
      id: 'task-1',
      input: { status: 'CANCELLED' },
    })
    expect(calls[0]?.query).not.toMatch(/\bhidden\b/)
  })

  it('sends a budget unit and the accepted payment methods', async () => {
    const { client, calls } = fakeClient({
      AdminUpdateTask: { adminUpdateTask: { id: 'task-1' } },
    })
    const result = await callTool(client, 'update_task', {
      id: 'task-1',
      budget: { amount: 40, currency: 'GBP', unit: 'CUSTOM', customUnit: 'per room' },
      paymentMethods: ['CARD', 'CASH'],
    })
    expect(result.isError).toBe(false)
    expect(calls[0]?.variables).toEqual({
      id: 'task-1',
      input: {
        budget: { amount: 40, currency: 'GBP', unit: 'CUSTOM', customUnit: 'per room' },
        paymentMethods: ['CASH', 'CARD'],
      },
    })
    expect(calls[0]?.query).not.toMatch(/\bautoDoneAt\b/)
    expect(calls[0]?.query).toMatch(/\bpaymentMethods\b/)
  })

  it('refuses the old budget shape, a custom unit without words, and an empty method list', async () => {
    const cases: Array<[Record<string, unknown>, string]> = [
      [
        { budget: { amount: 40, currency: 'GBP', type: 'ONE_OFF', paymentMethod: 'CASH' } },
        'budget.type',
      ],
      [{ budget: { amount: 40, currency: 'GBP', unit: 'CUSTOM' } }, 'customUnit'],
      [
        { budget: { amount: 40, currency: 'GBP', unit: 'TOTAL', customUnit: 'per room' } },
        'only goes with unit CUSTOM',
      ],
      [{ paymentMethods: [] }, 'at least one payment method'],
      [{ paymentMethods: ['CHEQUE'] }, 'paymentMethods must be any of'],
    ]
    for (const [args, message] of cases) {
      const { client, calls } = fakeClient()
      const refused = await callTool(client, 'update_task', { id: 'task-1', ...args })
      expect(refused.isError).toBe(true)
      expect(text(refused)).toContain(message)
      expect(calls).toEqual([])
    }
  })

  it('plans a delete without changing anything', async () => {
    const plan = {
      userIds: ['u1'],
      taskIds: ['t1', 't2'],
      blockingTaskIds: [],
      token: 'abc',
      counts: { users: 1, tasks: 2 },
    }
    const { client, calls } = fakeClient({
      AdminDeletePlan: { adminDeletePlan: plan },
    })
    const result = await callTool(client, 'delete_plan', {
      userIds: ['u1', 'u1'],
      taskIds: ['t2'],
    })
    expect(result.isError).toBe(false)
    expect(calls).toHaveLength(1)
    expect(calls[0]?.name).toBe('AdminDeletePlan')
    expect(calls[0]?.query).toMatch(/^\s*(fragment|query)\b/)
    expect(calls[0]?.query).not.toMatch(/\bmutation\b/)
    expect(calls[0]?.variables).toEqual({
      input: { userIds: ['u1'], taskIds: ['t2'] },
    })
    expect(text(result)).toContain('Nothing was deleted')
    expect(text(result)).toContain('"token": "abc"')

    const blocked = fakeClient({
      AdminDeletePlan: {
        adminDeletePlan: { ...plan, blockingTaskIds: ['t9'] },
      },
    })
    const refused = await callTool(blocked.client, 'delete_plan', {
      userIds: ['u1'],
    })
    expect(text(refused)).toContain('This plan cannot run')

    const empty = fakeClient()
    const none = await callTool(empty.client, 'delete_plan', {})
    expect(none.isError).toBe(true)
    expect(text(none)).toContain('at least one account id or task id')
    expect(empty.calls).toEqual([])
  })

  it('deletes for good only with the plan token and confirm: true', async () => {
    const args = { userIds: ['u1'], taskIds: ['t1'], token: 'abc' }
    for (const [bad, message] of [
      [{ ...args }, 'confirm: true'],
      [{ ...args, confirm: false }, 'confirm: true'],
      [{ userIds: ['u1'], confirm: true }, 'token'],
      [{ token: 'abc', confirm: true }, 'at least one account id or task id'],
    ] as Array<[Record<string, unknown>, string]>) {
      const { client, calls } = fakeClient()
      const refused = await callTool(client, 'delete_for_good', bad)
      expect(refused.isError).toBe(true)
      expect(text(refused)).toContain(message)
      expect(calls).toEqual([])
    }

    const { client, calls } = fakeClient({
      AdminDeleteForGood: {
        adminDeleteForGood: {
          userIds: ['u1'],
          taskIds: ['t1'],
          storedFilesRemoved: true,
          counts: { users: 1, tasks: 1 },
        },
      },
    })
    const result = await callTool(client, 'delete_for_good', {
      ...args,
      confirm: true,
    })
    expect(result.isError).toBe(false)
    expect(calls).toHaveLength(1)
    expect(calls[0]?.name).toBe('AdminDeleteForGood')
    expect(calls[0]?.variables).toEqual({
      input: { userIds: ['u1'], taskIds: ['t1'] },
      token: 'abc',
    })
    expect(text(result)).toContain('Deleted for good.')
  })

  it('lists tasks with the same variables as the panel', async () => {
    const { client, calls } = fakeClient({
      AdminTasks: { adminTasks: { items: [], nextCursor: null } },
    })
    const filters = {
      q: '507f1f77bcf86cd799439011',
      status: 'OPEN' as const,
      suspended: 'yes' as const,
      category: 'Plumbing',
      poster: '',
      budgetMin: null,
      budgetMax: null,
      budgetType: 'ALL' as const,
      from: '2026-01-01',
      to: '',
      bbox: null,
      view: 'list' as const,
      after: '',
      first: 10,
      sort: '',
      dir: 'desc' as const,
    }
    await callTool(client, 'list_tasks', {
      search: filters.q,
      status: 'OPEN',
      suspended: true,
      category: 'Plumbing',
      from: '2026-01-01',
      first: 10,
    })
    expect(calls[0]?.variables).toEqual(toTaskListQueryVariables(filters))
  })

  // FE-674: the same default as the Reports page, so nothing is left out unasked.
  it('lists reports of every type unless one is asked for', async () => {
    const { client, calls } = fakeClient()
    const every = JSON.parse(
      text(await callTool(client, 'list_reports', { status: 'OPEN' })),
    )
    await callTool(client, 'list_reports', { status: 'OPEN', targetType: 'WORKER' })

    expect(every.targetType).toBe('ALL')
    expect(calls.map((call) => call.name)).toEqual(['AdminReports', 'AdminReports'])
    expect(calls[0]?.variables).not.toHaveProperty('targetType')
    expect(calls[1]?.variables).toMatchObject({ targetType: 'WORKER' })
  })

  // FE-721: open first on every page, so an old open one is never far down.
  it('asks for the open reports and feedback first when no status is given', async () => {
    const { client, calls } = fakeClient()
    await callTool(client, 'list_reports', {})
    await callTool(client, 'list_feedback', { after: 'rest:f1' })
    expect(calls.map((call) => call.variables)).toEqual([
      { first: 25, status: 'OPEN' },
      { first: 26 },
      { first: 26, after: 'f1' },
    ])
  })

  it('reads one report or one message by its id, whatever else is asked', async () => {
    const report = { id: 'r1', reason: 'SCAM', status: 'DISMISSED' }
    const { client, calls } = fakeClient({
      AdminReports: { adminReports: { items: [report], nextCursor: null } },
      AdminFeedbacks: { adminFeedbacks: { items: [], nextCursor: null } },
    })
    const one = JSON.parse(
      text(await callTool(client, 'list_reports', { id: 'r1', status: 'OPEN' })),
    )
    const none = JSON.parse(text(await callTool(client, 'list_feedback', { id: 'f9' })))

    expect(one).toEqual({ id: 'r1', items: [report], nextCursor: null })
    expect(none).toEqual({ id: 'f9', items: [], nextCursor: null })
    expect(calls.map((call) => call.variables)).toEqual([
      { id: 'r1', first: 1 },
      { id: 'f9', first: 1 },
    ])
  })

  it('lists the reports about one person', async () => {
    const { client, calls } = fakeClient({
      AdminReports: { adminReports: { items: [], nextCursor: null } },
    })
    await callTool(client, 'list_reports', { about: 'user-1' })
    expect(calls.map((call) => call.variables)).toEqual([
      { first: 25, status: 'OPEN', about: 'user-1' },
      { first: 26, about: 'user-1' },
    ])
  })

  it('lists the feedback one email address left', async () => {
    const { client, calls } = fakeClient({
      AdminFeedbacks: { adminFeedbacks: { items: [], nextCursor: null } },
    })
    await callTool(client, 'list_feedback', { email: 'pat@x.test' })
    expect(calls.map((call) => call.variables)).toEqual([
      { first: 25, status: 'OPEN', email: 'pat@x.test' },
      { first: 26, email: 'pat@x.test' },
    ])
  })

  it('lists the workers whose right to work waits for a check', async () => {
    const { client, calls } = fakeClient({
      AdminUsers: { adminUsers: { items: [], nextCursor: null } },
    })
    await callTool(client, 'list_users', { rightToWorkWaiting: true })
    await callTool(client, 'list_users', { rightToWorkWaiting: false })
    expect(calls.map((call) => call.variables)).toEqual([
      { first: 25, rightToWorkWaiting: true },
      { first: 25 },
    ])
    expect(calls[0]?.query).toContain('pendingMethod')
  })

  it('reads how a right to work is checked, and never the share code or the birth date', async () => {
    const { client, calls } = fakeClient({
      AdminUserForAssistant: { adminUsers: { items: [{ id: 'user-1' }] } },
      AdminUsers: { adminUsers: { items: [] } },
      AdminWorkerHistory: { adminUsers: { items: [{ id: 'user-1', worker: null }] } },
    })
    await callTool(client, 'get_user', { id: 'user-1' })
    await callTool(client, 'list_users', {})
    await callTool(client, 'get_worker_history', { userId: 'user-1' })
    expect(calls[0]?.query).toContain('method')
    expect(calls[0]?.query).toContain('pendingMethod')
    for (const call of calls) {
      expect(call.query).not.toMatch(/\b(shareCode|renewalShareCode|dateOfBirth)\b/)
    }
  })

  it('reads the quotes, jobs and reviews of a worker', async () => {
    const reviews = Array.from({ length: 5 }, (_, index) => ({ id: `r${index}` }))
    const { client, calls } = fakeClient({
      AdminWorkerHistory: {
        adminUsers: {
          items: [
            {
              id: 'user-1',
              worker: {
                id: 'worker-1',
                quotesSentCount: 1,
                adminQuotes: [{ id: 'quote-1' }],
                completedJobsCount: 0,
                completedJobs: [],
                ratingSummary: { average: 5, count: 5 },
                reviews,
              },
            },
          ],
        },
      },
    })
    const result = await callTool(client, 'get_worker_history', {
      userId: 'user-1',
      first: 3,
    })
    expect(calls[0]?.variables).toEqual({ id: 'user-1', first: 3 })
    expect(result.structuredContent).toMatchObject({
      userId: 'user-1',
      quotes: [{ id: 'quote-1' }],
      jobs: [],
      reviews: [{ id: 'r0' }, { id: 'r1' }, { id: 'r2' }],
      reviewsCount: 5,
    })
  })

  it('says so when the person has no worker profile', async () => {
    const { client } = fakeClient({
      AdminWorkerHistory: { adminUsers: { items: [{ id: 'user-1', worker: null }] } },
    })
    const result = await callTool(client, 'get_worker_history', { userId: 'user-1' })
    expect(result.isError).toBe(true)
    expect(text(result)).toContain('not a worker')
  })

  it('records a right to work check only after confirm', async () => {
    const refused = fakeClient()
    const asked = await callTool(refused.client, 'record_right_to_work', {
      userId: 'user-1',
      method: 'MANUAL_PASSPORT',
      passed: true,
    })
    expect(asked.isError).toBe(true)
    expect(text(asked)).toContain('confirm: true')
    expect(refused.calls).toEqual([])

    const { client, calls } = fakeClient({
      AdminRecordRightToWorkCheck: { adminRecordRightToWorkCheck: { id: 'user-1' } },
    })
    const result = await callTool(client, 'record_right_to_work', {
      userId: 'user-1',
      method: 'MANUAL_PASSPORT',
      passed: true,
      confirm: true,
    })
    expect(result.isError).toBe(false)
    expect(calls[0]).toMatchObject({
      name: 'AdminRecordRightToWorkCheck',
      variables: {
        userId: 'user-1',
        method: 'MANUAL_PASSPORT',
        passed: true,
        expiresAt: null,
        recheckAt: null,
      },
    })
  })

  it('takes the end of a time-limited right, with the same rules as the panel', async () => {
    const { client, calls } = fakeClient({
      AdminRecordRightToWorkCheck: { adminRecordRightToWorkCheck: { id: 'user-1' } },
    })
    const base = {
      userId: 'user-1',
      method: 'SHARE_CODE',
      passed: true,
      confirm: true,
    }
    const past = await callTool(client, 'record_right_to_work', {
      ...base,
      endsOn: '2020-01-31',
    })
    expect(past.isError).toBe(true)
    expect(calls).toEqual([])

    await callTool(client, 'record_right_to_work', { ...base, endsOn: '2099-01-31' })
    expect(calls[0]?.variables).toMatchObject({
      expiresAt: new Date(2099, 0, 31, 23, 59, 59, 999).toISOString(),
      recheckAt: null,
    })
  })

  it('refuses an end date on a failed check', async () => {
    const { client, calls } = fakeClient()
    const result = await callTool(client, 'record_right_to_work', {
      userId: 'user-1',
      method: 'SHARE_CODE',
      passed: false,
      endsOn: '2099-01-31',
      confirm: true,
    })
    expect(result.isError).toBe(true)
    expect(calls).toEqual([])
  })

  it('refuses to record the kind of check only a provider can give', async () => {
    const { client, calls } = fakeClient()
    const result = await callTool(client, 'record_right_to_work', {
      userId: 'user-1',
      method: 'PASSPORT',
      passed: true,
      confirm: true,
    })
    expect(result.isError).toBe(true)
    expect(calls).toEqual([])
  })

  it('puts a refusal by the API in plain words', async () => {
    const { client } = fakeClient()
    client.graphql = async () => {
      throw new Error('RIGHT_TO_WORK_SHARE_CODE_WAITING')
    }
    const result = await callTool(client, 'record_right_to_work', {
      userId: 'user-1',
      method: 'MANUAL_PASSPORT',
      passed: true,
      confirm: true,
    })
    expect(text(result)).toContain('A share code is waiting')
  })

  it('dry-runs an announcement by default and will not send without confirm', async () => {
    const checked = fakeClient({
      AdminSendSystemFlash: {
        adminSendSystemFlash: {
          dryRun: true,
          recipientCount: 2,
          audit: { id: 'audit-1' },
        },
      },
    })
    const dry = await callTool(checked.client, 'send_announcement', {
      title: 'Hello',
      body: 'A short note.',
      userIds: ['user-1'],
    })
    expect(dry.isError).toBe(false)
    expect(checked.calls).toHaveLength(1)
    expect(inputOf(checked.calls[0]).dryRun).toBe(true)

    const unconfirmed = fakeClient()
    const refused = await callTool(unconfirmed.client, 'send_announcement', {
      title: 'Hello',
      body: 'A short note.',
      userIds: ['user-1'],
      dryRun: false,
    })
    expect(refused.isError).toBe(true)
    expect(unconfirmed.calls).toEqual([])

    const empty = fakeClient()
    const nobody = await callTool(empty.client, 'send_announcement', {
      title: 'Hello',
      body: 'A short note.',
    })
    expect(nobody.isError).toBe(true)
    expect(text(nobody)).toContain('no send-to-everyone')
    expect(empty.calls).toEqual([])
  })

  it('sends only after a recipient check that found someone', async () => {
    const sent = fakeClient({
      AdminSendSystemFlash: {
        adminSendSystemFlash: {
          dryRun: false,
          recipientCount: 2,
          audit: { id: 'audit-2' },
        },
      },
    })
    const result = await callTool(sent.client, 'send_announcement', {
      title: 'Hello',
      body: 'A short note.',
      cohortKeys: ['founding_workers'],
      dryRun: false,
      confirm: true,
    })
    expect(result.isError).toBe(false)
    expect(sent.calls.map((call) => inputOf(call).dryRun)).toEqual([true, false])

    const none = fakeClient({
      AdminSendSystemFlash: {
        adminSendSystemFlash: {
          dryRun: true,
          recipientCount: 0,
          audit: { id: 'audit-3' },
        },
      },
    })
    const blocked = await callTool(none.client, 'send_announcement', {
      title: 'Hello',
      body: 'A short note.',
      userIds: ['user-1'],
      dryRun: false,
      confirm: true,
    })
    expect(blocked.isError).toBe(true)
    expect(text(blocked)).toContain('Nothing was sent')
    expect(none.calls).toHaveLength(1)
  })

  it('says that a send which broke off may have reached some people', async () => {
    const { client } = fakeClient({
      AdminSendSystemFlash: {
        adminSendSystemFlash: {
          dryRun: true,
          recipientCount: 2,
          audit: { id: 'audit-4' },
        },
      },
    })
    const sendWith = async (message: string) => {
      const breaks: typeof client = {
        ...client,
        graphql: (document, variables) =>
          inputOf({ variables }).dryRun
            ? client.graphql(document, variables)
            : Promise.reject(new Error(message)),
      }
      return callTool(breaks, 'send_announcement', {
        title: 'Hello',
        body: 'A short note.',
        userIds: ['user-1', 'user-2'],
        dryRun: false,
        confirm: true,
      })
    }
    const broke = await sendWith('Something went wrong. Try again.')
    expect(broke.isError).toBe(true)
    expect(text(broke)).toBe(
      'The send broke off. Some people may have it already, so check before sending again.',
    )
    // Refused before anything was sent.
    expect(text(await sendWith('ADMIN_FLASH_RATE_LIMITED'))).toBe(
      'Too many checks or sends in the last hour. Try again later.',
    )
  })

  it('keeps dashboard product numbers when the ops query fails', async () => {
    const { client } = fakeClient({ throwOps: true })
    const result = await callTool(client, 'ops_summary', { range: 'LAST_30_DAYS' })
    expect(result.isError).toBe(false)
    const body = result.structuredContent as {
      ops: null
      opsError: string
      product: { configured: boolean }
    }
    expect(body.ops).toBeNull()
    expect(body.opsError).toBe('ops down')
    expect(body.product.configured).toBe(false)
  })

  it('reports a missing user instead of an empty edit', async () => {
    const { client } = fakeClient({
      AdminUserDetail: { adminUsers: { items: [] } },
    })
    const result = await callTool(client, 'get_user', { id: 'missing' })
    expect(result.isError).toBe(true)
    expect(text(result)).toBe('User not found.')
  })
})

function inputOf(call: { variables: unknown } | undefined): { dryRun: boolean } {
  const variables = call?.variables as { input: { dryRun: boolean } }
  return variables.input
}
