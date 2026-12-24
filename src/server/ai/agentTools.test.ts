import { print, type DocumentNode } from 'graphql'
import { describe, expect, it } from 'vitest'

import { ADMIN_MCP_TOOLS } from '@/server/mcp/tools'
import type { AdminMcpClient } from '@/server/mcp/types'

import {
  agentTools,
  describeWaiting,
  isRead,
  RESULT_MAX,
  runConfirmed,
  runRead,
} from './agentTools'

function fakeClient(results: Record<string, unknown> = {}) {
  const calls: { name: string; variables: unknown }[] = []
  const client: AdminMcpClient = {
    async graphql(document: DocumentNode, variables?: object) {
      const name = /(?:query|mutation)\s+(\w+)/.exec(print(document))?.[1] ?? ''
      calls.push({ name, variables })
      const answer = results[name]
      if (answer instanceof Error) throw answer
      return (answer ?? {}) as never
    },
    async publicGraphql() {
      return {} as never
    },
    async dashboardProduct() {
      return {}
    },
    async personAnalytics() {
      return {}
    },
    async taskAnalytics() {
      return {}
    },
  }
  return { client, calls }
}

const WREN = {
  id: 'u1',
  email: 'wren@example.com',
  profile: { name: 'Wren Example' },
}
const wrenFound = { AdminUserForAssistant: { adminUsers: { items: [WREN] } } }

describe('the tools the agent is given', () => {
  it('are the admin MCP tools, all of them', () => {
    expect(agentTools().map((tool) => tool.name)).toEqual(
      ADMIN_MCP_TOOLS.map((tool) => tool.name),
    )
  })

  it('never offer the model a confirm argument', () => {
    for (const tool of agentTools()) {
      const schema = tool.inputSchema as {
        properties: Record<string, unknown>
        required: string[]
      }
      expect(schema.properties).not.toHaveProperty('confirm')
      expect(schema.required).not.toContain('confirm')
    }
  })

  it('leave the MCP server’s own schemas as they were', () => {
    agentTools()
    const suspend = ADMIN_MCP_TOOLS.find((tool) => tool.name === 'set_task_suspended')
    expect((suspend?.inputSchema.required as string[])).toContain('confirm')
  })

  it('count as a read only when the tool is marked read only', () => {
    expect(isRead('get_user')).toBe(true)
    expect(isRead('delete_plan')).toBe(true)
    expect(isRead('update_task')).toBe(false)
    expect(isRead('send_announcement')).toBe(false)
    expect(isRead('delete_for_good')).toBe(false)
    // A name nobody knows is never run by itself.
    expect(isRead('drop_database')).toBe(false)
    expect(isRead('constructor')).toBe(false)
  })
})

describe('runRead', () => {
  it('answers with compact JSON', async () => {
    const { client } = fakeClient(wrenFound)
    const result = await runRead(client, { id: 'c1', name: 'get_user', args: { id: 'u1' } })
    expect(result).toEqual({
      id: 'c1',
      name: 'get_user',
      text: JSON.stringify({ user: WREN }),
      isError: false,
      words: 'Wren Example',
    })
  })

  it('counts what was found in the whole answer, not in what is left of it', async () => {
    const items = Array.from({ length: 90 }, (_, index) => ({
      id: `u${index}`,
      bio: 'x'.repeat(1000),
    }))
    const { client } = fakeClient({ AdminUsers: { adminUsers: { items, nextCursor: 'u89' } } })
    const result = await runRead(client, { id: 'c1', name: 'list_users', args: {} })
    expect(result.text).toMatch(/cut here/i)
    expect(result.words).toBe('90 people, and there are more')
  })

  it('refuses a tool that changes something, without calling the API', async () => {
    const { client, calls } = fakeClient()
    const result = await runRead(client, {
      id: 'c1',
      name: 'set_user_disabled',
      args: { id: 'u1', disabled: true, confirm: true },
    })
    expect(result.isError).toBe(true)
    expect(calls).toEqual([])
  })

  it('says so when a tool does not exist', async () => {
    const { client } = fakeClient()
    const result = await runRead(client, { id: 'c1', name: 'nope', args: {} })
    expect(result.isError).toBe(true)
    expect(result.text).toContain('nope')
  })

  it('gives the model the API’s error to work with', async () => {
    const { client } = fakeClient({ AdminTask: new Error('TASK_NOT_FOUND') })
    const result = await runRead(client, { id: 'c1', name: 'get_task', args: { id: 't1' } })
    expect(result).toMatchObject({ isError: true, text: 'TASK_NOT_FOUND' })
  })

  it('cuts an answer that is too long, and says it did', async () => {
    const long = { ...WREN, bio: 'x'.repeat(RESULT_MAX + 5000) }
    const { client } = fakeClient({ AdminUserForAssistant: { adminUsers: { items: [long] } } })
    const result = await runRead(client, { id: 'c1', name: 'get_user', args: { id: 'u1' } })
    expect(result.text.length).toBeLessThan(RESULT_MAX + 300)
    expect(result.text).toMatch(/cut here/i)
  })
})

describe('runConfirmed', () => {
  it('adds confirm itself, only after the click, and runs the change', async () => {
    const { client, calls } = fakeClient({
      AdminSetUserDisabled: { adminSetUserDisabled: { ...WREN, disabled: true } },
    })
    const result = await runConfirmed(client, {
      id: 'c1',
      name: 'set_user_disabled',
      args: { id: 'u1', disabled: true },
    })
    expect(result.isError).toBe(false)
    expect(calls).toEqual([
      { name: 'AdminSetUserDisabled', variables: { id: 'u1', disabled: true } },
    ])
  })

  it('does not add confirm to a tool that has none', async () => {
    const { client, calls } = fakeClient({
      AdminUpdateReportStatus: { adminUpdateReportStatus: { id: 'r1', status: 'REVIEWED' } },
    })
    const result = await runConfirmed(client, {
      id: 'c1',
      name: 'update_report_status',
      args: { id: 'r1', status: 'REVIEWED' },
    })
    expect(result.isError).toBe(false)
    expect(calls.map((call) => call.name)).toEqual(['AdminUpdateReportStatus'])
  })

  it('refuses a read and an unknown name', async () => {
    const { client, calls } = fakeClient(wrenFound)
    for (const name of ['get_user', 'nope']) {
      const result = await runConfirmed(client, { id: 'c1', name, args: { id: 'u1' } })
      expect(result.isError).toBe(true)
    }
    expect(calls).toEqual([])
  })
})

describe('describeWaiting: what the confirmation card shows', () => {
  it('names the person an id belongs to, looked up and not taken from the model', async () => {
    const { client } = fakeClient(wrenFound)
    const call = { id: 'c1', name: 'set_user_disabled', args: { id: 'u1', disabled: true } }
    expect(await describeWaiting(client, call)).toMatchObject({
      call,
      title: 'Disable or re-enable a user',
      danger: true,
      targets: [{ label: 'Wren Example, wren@example.com', href: '/users/u1' }],
    })
  })

  it('names the task', async () => {
    const { client } = fakeClient({ AdminTask: { adminTask: { task: { id: 't1', title: 'Fix a tap' } } } })
    const card = await describeWaiting(client, {
      id: 'c1',
      name: 'update_task',
      args: { id: 't1', title: 'New title' },
    })
    expect(card.targets).toEqual([{ label: 'Fix a tap', href: '/tasks/t1' }])
    expect(card.danger).toBe(false)
  })

  it('says when the id belongs to nobody', async () => {
    const { client } = fakeClient({ AdminUserForAssistant: { adminUsers: { items: [] } } })
    const card = await describeWaiting(client, {
      id: 'c1',
      name: 'end_worker_pro',
      args: { userId: 'u9' },
    })
    expect(card.targets).toEqual([
      { label: 'Nobody found for the id u9. Do not confirm this.', href: null },
    ])
  })

  it('says when there is no such task', async () => {
    const { client } = fakeClient({ AdminTask: new Error('TASK_NOT_FOUND') })
    const card = await describeWaiting(client, {
      id: 'c1',
      name: 'set_task_suspended',
      args: { id: 't9', suspended: true },
    })
    expect(card.targets).toEqual([
      { label: 'No task found for the id t9. Do not confirm this.', href: null },
    ])
  })

  it('names the report', async () => {
    const report = {
      id: 'r1',
      reason: 'SCAM',
      status: 'OPEN',
      targetType: 'TASK',
      targetId: 't1',
      targetLabel: 'Fix a tap',
      reporterUserId: 'u2',
      reporter: { id: 'u2', email: 'mika@example.com', profile: { name: 'Mika Example' } },
      createdAt: '2026-12-01T10:00:00Z',
    }
    const { client, calls } = fakeClient({
      AdminReports: { adminReports: { items: [report] } },
    })
    const card = await describeWaiting(client, {
      id: 'c1',
      name: 'update_report_status',
      args: { id: 'r1', status: 'DISMISSED' },
    })
    expect(card.targets).toEqual([
      {
        label: 'Fix a tap, reported as “Scam” by Mika Example',
        href: '/reports?id=r1',
      },
    ])
    // That one, however old it is.
    expect(calls).toEqual([{ name: 'AdminReports', variables: { id: 'r1', first: 1 } }])
  })

  it('names the feedback', async () => {
    const row = {
      id: 'f1',
      email: 'wren@example.com',
      name: 'Wren Example',
      category: 'BUG',
      message: 'The map does not load.',
      status: 'OPEN',
      createdAt: '2026-12-01T10:00:00Z',
    }
    const { client, calls } = fakeClient({
      AdminFeedbacks: { adminFeedbacks: { items: [row] } },
    })
    const card = await describeWaiting(client, {
      id: 'c1',
      name: 'update_feedback_status',
      args: { id: 'f1', status: 'REVIEWED' },
    })
    expect(card.targets).toEqual([
      { label: 'Wren Example: “The map does not load.”', href: '/feedback?id=f1' },
    ])
    expect(calls).toEqual([{ name: 'AdminFeedbacks', variables: { id: 'f1', first: 1 } }])
  })

  it.each([
    ['update_report_status', { id: 'r9' }, 'No report found for the id r9. Do not confirm this.'],
    ['update_feedback_status', { id: 'f9' }, 'No feedback found for the id f9. Do not confirm this.'],
    // Then the look-up lists the newest, and none of them is meant.
    ['update_report_status', {}, 'No report found for the id undefined. Do not confirm this.'],
  ])('%s says when there is none with the id %o', async (name, args, label) => {
    const newest = [{ id: 'other' }]
    const { client } = fakeClient({
      AdminReports: { adminReports: { items: 'id' in args ? [] : newest } },
      AdminFeedbacks: { adminFeedbacks: { items: [] } },
    })
    const card = await describeWaiting(client, {
      id: 'c1',
      name,
      args: { ...args, status: 'REVIEWED' },
    })
    expect(card.targets).toEqual([{ label, href: null }])
  })

  it('never shows or keeps a confirm the model sent', async () => {
    const { client } = fakeClient(wrenFound)
    const card = await describeWaiting(client, {
      id: 'c1',
      name: 'end_worker_pro',
      args: { userId: 'u1', confirm: true },
    })
    expect(card.call.args).toEqual({ userId: 'u1' })
  })

  it('lists what a delete would take, from a fresh plan', async () => {
    const { client } = fakeClient({
      ...wrenFound,
      AdminDeletePlan: {
        adminDeletePlan: {
          userIds: ['u1'],
          taskIds: ['t1', 't2'],
          blockingTaskIds: [],
          token: 'tok',
          counts: { users: 1, tasks: 2, quotes: 0, messages: 3 },
        },
      },
    })
    const card = await describeWaiting(client, {
      id: 'c1',
      name: 'delete_for_good',
      args: { userIds: ['u1'], token: 'tok' },
    })
    expect(card.targets.map((target) => target.label)).toEqual([
      'Wren Example, wren@example.com',
      'In all: 1 user, 2 tasks, 3 messages.',
    ])
  })

  it('warns when the delete plan is no longer the one the model read', async () => {
    const { client } = fakeClient({
      ...wrenFound,
      AdminDeletePlan: {
        adminDeletePlan: {
          userIds: ['u1'],
          taskIds: [],
          blockingTaskIds: [],
          token: 'newer',
          counts: { users: 1 },
        },
      },
    })
    const card = await describeWaiting(client, {
      id: 'c1',
      name: 'delete_for_good',
      args: { userIds: ['u1'], token: 'older' },
    })
    expect(card.targets.at(-1)?.label).toMatch(/plan has changed/i)
  })
})
