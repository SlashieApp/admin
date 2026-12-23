import type { ToolCall, ToolResult, WaitingCall, WaitingTarget } from '@/lib/ai/chat'
import { displayName } from '@/lib/dossier'
import {
  feedbackPreview,
  submitterLabel,
  type FeedbackRow,
} from '@/lib/feedback'
import { itemPath } from '@/lib/inboxAddress'
import {
  reporterLabel,
  reportReasonLabel,
  reportTargetHref,
  taskTitle,
  type ReportRow,
} from '@/lib/reports'
import { ADMIN_MCP_TOOLS, callTool } from '@/server/mcp/tools'
import type { AdminMcpClient } from '@/server/mcp/types'

/**
 * The admin MCP's tools, as the panel's own AI agent gets them (BE-174). The
 * same tools an outside assistant has, with one difference: `confirm` is never
 * the model's to give. A tool that only reads runs by itself. Every other one
 * waits for the admin's click, and only then is `confirm` added, here.
 */
export type AgentTool = {
  name: string
  title: string
  description: string
  inputSchema: Record<string, unknown>
}

/** Longest tool answer the model gets, in characters. */
export const RESULT_MAX = 60_000

/** People and tasks a card looks up by name. A longer list ends in a count. */
const TARGETS_MAX = 10

type Schema = { properties: Record<string, unknown>; required?: string[] }

const BY_NAME = new Map(ADMIN_MCP_TOOLS.map((tool) => [tool.name, tool]))

export function agentTools(): AgentTool[] {
  return ADMIN_MCP_TOOLS.map((tool) => ({
    name: tool.name,
    title: tool.title,
    description: tool.description,
    inputSchema: withoutConfirm(tool.inputSchema),
  }))
}

/** Only a tool marked read only runs by itself. An unknown name never does. */
export function isRead(name: string): boolean {
  return BY_NAME.get(name)?.annotations.readOnlyHint === true
}

/** A change that can be put to the admin on a card. */
export function isChange(call: ToolCall): boolean {
  return BY_NAME.has(call.name) && !isRead(call.name) && !call.problem
}

export async function runRead(
  client: AdminMcpClient,
  call: ToolCall,
): Promise<ToolResult> {
  if (call.problem) return failed(call, call.problem)
  if (!BY_NAME.has(call.name)) {
    return failed(call, `There is no tool called ${call.name}.`)
  }
  if (!isRead(call.name)) {
    return failed(call, `${call.name} changes something, so it waits for the admin.`)
  }
  return run(client, call, call.args)
}

/** The admin clicked Confirm on this exact call. */
export async function runConfirmed(
  client: AdminMcpClient,
  call: ToolCall,
): Promise<ToolResult> {
  const tool = BY_NAME.get(call.name)
  if (!tool || !isChange(call)) {
    return failed(call, `${call.name} is not a change that can be confirmed.`)
  }
  const asks = 'confirm' in (tool.inputSchema as Schema).properties
  const args = argsWithoutConfirm(call.args)
  return run(client, call, asks ? { ...args, confirm: true } : args)
}

/** What the confirmation card shows. Names are looked up, never the model's word. */
export async function describeWaiting(
  client: AdminMcpClient,
  call: ToolCall,
): Promise<WaitingCall> {
  const tool = BY_NAME.get(call.name)
  const args = argsWithoutConfirm(call.args)
  return {
    call: { ...call, args },
    title: tool?.title ?? call.name,
    danger: tool?.annotations.destructiveHint === true,
    targets: await targetsOf(client, call.name, args),
  }
}

async function run(
  client: AdminMcpClient,
  call: ToolCall,
  args: Record<string, unknown>,
): Promise<ToolResult> {
  const answer = await callTool(client, call.name, args)
  if (answer.isError) {
    const content = answer.content as Array<{ text: string }>
    return failed(call, content[0]?.text ?? 'Something went wrong')
  }
  const text = JSON.stringify(answer.structuredContent) ?? ''
  return {
    id: call.id,
    name: call.name,
    text:
      text.length > RESULT_MAX
        ? `${text.slice(0, RESULT_MAX)}\n[Cut here: the answer was too long. Ask for fewer rows, or narrow the search.]`
        : text,
    isError: false,
  }
}

function failed(call: ToolCall, text: string): ToolResult {
  return { id: call.id, name: call.name, text, isError: true }
}

function withoutConfirm(schema: Record<string, unknown>): Record<string, unknown> {
  const { properties, required = [] } = schema as Schema
  return {
    ...schema,
    properties: argsWithoutConfirm(properties),
    required: required.filter((key) => key !== 'confirm'),
  }
}

function argsWithoutConfirm(args: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(args).filter(([key]) => key !== 'confirm'))
}

type Lookup = (
  client: AdminMcpClient,
  args: Record<string, unknown>,
) => Promise<WaitingTarget[]>

const theTask: Lookup = async (client, args) => [await taskTarget(client, args.id)]
const theUser: Lookup = async (client, args) => [await userTarget(client, args.id)]
const theWorker: Lookup = async (client, args) => [
  await userTarget(client, args.userId),
]

/** Which tools are about someone, and how to find out who. */
const TARGETS: Record<string, Lookup> = {
  update_task: theTask,
  set_task_suspended: theTask,
  update_user: theUser,
  set_user_disabled: theUser,
  set_worker_pro: theWorker,
  end_worker_pro: theWorker,
  record_right_to_work: theWorker,
  update_report_status: reportTarget,
  update_feedback_status: feedbackTarget,
  send_announcement: (client, args) => userTargets(client, args.userIds),
  delete_for_good: deleteTargets,
}

async function targetsOf(
  client: AdminMcpClient,
  name: string,
  args: Record<string, unknown>,
): Promise<WaitingTarget[]> {
  const lookup = Object.hasOwn(TARGETS, name) ? TARGETS[name] : undefined
  return lookup ? lookup(client, args) : []
}

type Person = Parameters<typeof displayName>[0] & { email?: string | null }

async function userTarget(client: AdminMcpClient, id: unknown): Promise<WaitingTarget> {
  const answer = await callTool(client, 'get_user', { id })
  const user = (answer.structuredContent as { user?: Person } | undefined)?.user
  if (!user) return notFound('Nobody', id)
  const name = displayName(user)
  const email = user.email?.trim()
  return {
    label: email && email !== name ? `${name}, ${email}` : name,
    href: `/users/${encodeURIComponent(String(id))}`,
  }
}

async function userTargets(
  client: AdminMcpClient,
  ids: unknown,
): Promise<WaitingTarget[]> {
  if (!Array.isArray(ids)) return []
  const named = await Promise.all(
    ids.slice(0, TARGETS_MAX).map((id) => userTarget(client, id)),
  )
  const more = ids.length - named.length
  return more > 0 ? [...named, { label: `and ${more} more`, href: null }] : named
}

async function taskTarget(client: AdminMcpClient, id: unknown): Promise<WaitingTarget> {
  const answer = await callTool(client, 'get_task', { id })
  const found = answer.structuredContent as
    | { dossier?: { task?: { title?: string | null } | null } }
    | undefined
  const task = found?.dossier?.task
  if (!task) return notFound('No task', id)
  return {
    label: task.title?.trim() || 'Untitled task',
    href: `/tasks/${encodeURIComponent(String(id))}`,
  }
}

/** The inboxes have no single lookup, so the newest page is searched. */
const NEWEST = 100

async function reportTarget(
  client: AdminMcpClient,
  { id }: Record<string, unknown>,
): Promise<WaitingTarget[]> {
  const report = await newestItem<ReportRow>(client, 'list_reports', id)
  if (!report) return [notAmongNewest('report', id)]
  const reason = reportReasonLabel(report.reason)
  return [
    {
      label: `${taskTitle(report)}, reported as “${reason}” by ${reporterLabel(report)}`,
      href: reportTargetHref(report),
    },
  ]
}

async function feedbackTarget(
  client: AdminMcpClient,
  { id }: Record<string, unknown>,
): Promise<WaitingTarget[]> {
  const row = await newestItem<FeedbackRow>(client, 'list_feedback', id)
  if (!row) return [notAmongNewest('feedback', id)]
  return [
    {
      label: `${submitterLabel(row)}: “${feedbackPreview(row.message)}”`,
      href: itemPath('feedback', row.id),
    },
  ]
}

async function newestItem<T extends { id: string }>(
  client: AdminMcpClient,
  tool: string,
  id: unknown,
): Promise<T | undefined> {
  const answer = await callTool(client, tool, { first: NEWEST })
  const page = answer.structuredContent as { items?: T[] } | undefined
  return page?.items?.find((item) => item.id === id)
}

function notAmongNewest(what: string, id: unknown): WaitingTarget {
  return {
    label: `The ${what} ${String(id)} is not among the newest ${NEWEST}. Check it before you confirm.`,
    href: null,
  }
}

function notFound(who: string, id: unknown): WaitingTarget {
  return {
    label: `${who} found for the id ${String(id)}. Do not confirm this.`,
    href: null,
  }
}

type DeletePlan = {
  userIds: string[]
  token: string
  counts: Record<string, number>
}

/** What a delete would take now, from the plan and not from the model's words. */
async function deleteTargets(
  client: AdminMcpClient,
  args: Record<string, unknown>,
): Promise<WaitingTarget[]> {
  const answer = await callTool(client, 'delete_plan', {
    ...(args.userIds === undefined ? {} : { userIds: args.userIds }),
    ...(args.taskIds === undefined ? {} : { taskIds: args.taskIds }),
  })
  const plan = (answer.structuredContent as { plan?: DeletePlan } | undefined)?.plan
  if (!plan) return [{ label: 'The delete plan could not be read. Do not confirm this.', href: null }]
  const counts = Object.entries(plan.counts)
    .filter(([, count]) => count > 0)
    .map(([kind, count]) => `${count} ${kind.replace(/([A-Z])/g, ' $1').toLowerCase()}`)
  return [
    ...(await userTargets(client, plan.userIds)),
    { label: `In all: ${counts.join(', ') || 'nothing'}.`, href: null },
    ...(plan.token === args.token
      ? []
      : [{ label: 'The plan has changed since the agent read it, so the API will refuse this.', href: null }]),
  ]
}
