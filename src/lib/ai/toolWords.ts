import { inWords } from '@/lib/dossier'
import {
  categoryLabel,
  feedbackStatusLabel,
  type FeedbackCategory,
  type FeedbackStatus,
} from '@/lib/feedback'
import { periodLabel, type AdminOpsRange } from '@/lib/opsRange'
import {
  reportStatusLabel,
  reportTypeLabel,
  type ReportStatus,
  type ReportTargetType,
} from '@/lib/reports'
import { budgetUnitOptionLabel, paymentMethodLabel } from '@/lib/taskBudget'
import { taskBudgetTypeLabel, taskStatusLabel } from '@/lib/taskList'

import type { ToolCall, WaitingCall } from './chat'

/**
 * What each tool is called on screen (BE-174). The tools are the API's
 * (`src/services/adminMcp/tools.ts` in SlashieApp/apollo), and so are the words
 * for what came of one. A new tool there needs one entry here: without it the
 * chat shows the tool's own name.
 */

type Lookup = {
  did: string
  /** The same for one row of a list, by its id. */
  one?: string
}

/** Tools that only read: a line of what was done. */
const LOOKUPS: Record<string, Lookup> = {
  ops_summary: { did: 'Read the numbers on Home' },
  list_tasks: { did: 'Searched the tasks' },
  get_task: { did: 'Read a task' },
  list_task_categories: { did: 'Read the list of categories' },
  list_users: { did: 'Searched for people' },
  get_user: { did: 'Read a person’s account' },
  get_worker_history: { did: 'Read a worker’s quotes, jobs and reviews' },
  list_reports: { did: 'Searched the reports', one: 'Read a report' },
  feedback_summary: { did: 'Read the feedback counts' },
  list_feedback: {
    did: 'Searched the feedback',
    one: 'Read a feedback message',
  },
  feedback_draft_reply: { did: 'Read a draft reply. Nothing was sent' },
  task_analytics: { did: 'Read a task’s analytics' },
  user_analytics: { did: 'Read a person’s analytics' },
  wiki_list_files: { did: 'Read the list of wiki pages' },
  wiki_search_files: { did: 'Searched the wiki' },
  wiki_read_file: { did: 'Read a wiki page' },
  delete_plan: {
    did: 'Worked out what a deletion would take. Nothing was deleted',
  },
}

type ChangeWords = {
  title: string
  /** The same once it was made. */
  done: string
  /** What comes of it, when the title does not say it all. */
  because?: string
  /** Red button. Left out: as the tool itself is marked. */
  danger?: boolean
}

/** Tools that change something, as the question on the card. */
const CHANGES: Record<string, (args: Record<string, unknown>) => ChangeWords> = {
  update_task: () => ({ title: 'Edit this task', done: 'Edited the task' }),
  update_user: () => ({
    title: 'Edit this person’s account',
    done: 'Edited the person’s account',
  }),
  set_task_suspended: ({ suspended }) =>
    suspended === false
      ? {
          title: 'Lift the suspension on this task',
          done: 'Lifted the suspension on the task',
          because:
            'It can appear in search again, and its quotes and bookings go on. If the poster’s account is disabled, it stays suspended.',
          danger: false,
        }
      : {
          title: 'Suspend this task',
          done: 'Suspended the task',
          because:
            'It leaves search, and its quotes and bookings are frozen until the suspension is lifted.',
        },
  set_user_disabled: ({ disabled }) =>
    disabled === false
      ? {
          title: 'Let this account back in',
          done: 'Let the account back in',
          because:
            'The tasks they posted, and their quotes and bookings, go on. Tasks Slashie suspended directly stay suspended.',
          danger: false,
        }
      : {
          title: 'Disable this account',
          done: 'Disabled the account',
          because:
            'It also suspends every task they posted and freezes their quotes and bookings.',
        },
  set_worker_pro: () => ({
    title: 'Give this worker Slashie Pro',
    done: 'Gave the worker Slashie Pro',
    because:
      'It works like the paid plan and does not renew. Stripe is not changed, so a worker who already pays keeps paying.',
  }),
  end_worker_pro: () => ({
    title: 'End this worker’s Slashie Pro now',
    done: 'Ended the worker’s Slashie Pro',
    because:
      'They go back to Free and its monthly quote limit. Stripe is not changed.',
  }),
  record_right_to_work: ({ passed }) =>
    passed === true
      ? {
          title: 'Record the right to work check as Passed',
          done: 'Recorded the right to work check as Passed',
          because:
            'Only confirm a check a person has done. The worker gets the Verified tick once their tax details are on file too.',
          danger: false,
        }
      : {
          title: 'Record the right to work check as Failed',
          done: 'Recorded the right to work check as Failed',
          because:
            'Only confirm a check a person has done. A worker who is verified by this check loses the tick.',
        },
  update_report_status({ status }) {
    const as = reportStatusLabel(status as ReportStatus) ?? status
    return { title: `Mark this report as ${as}`, done: `Marked the report as ${as}` }
  },
  update_feedback_status({ status }) {
    const as = feedbackStatusLabel(status as FeedbackStatus) ?? status
    return { title: `Mark this feedback as ${as}`, done: `Marked the feedback as ${as}` }
  },
  send_announcement: ({ dryRun }) =>
    dryRun === false
      ? {
          title: 'Send this announcement now',
          done: 'Sent the announcement',
          because:
            'It goes out at once, as a Slashie message and a push, and cannot be taken back.',
        }
      : {
          title: 'Try this announcement out. Nothing is sent',
          done: 'Tried the announcement out. Nothing was sent',
          danger: false,
        },
  delete_for_good: () => ({
    title: 'Delete for good',
    done: 'Deleted for good',
    because:
      'The accounts and tasks go, with their quotes, bookings, conversations, reviews and files. This cannot be undone.',
  }),
}

export const TOOL_NAMES = {
  lookups: Object.keys(LOOKUPS),
  changes: Object.keys(CHANGES),
}

export function lookupWords({ name, args }: Pick<ToolCall, 'name' | 'args'>): string {
  if (!Object.hasOwn(LOOKUPS, name)) return name
  const { did, one } = LOOKUPS[name]
  return one && args.id ? one : did
}

/** A tool that has no words yet shows its own title. */
export function changeWords({
  call,
  title,
  danger,
}: Pick<WaitingCall, 'call' | 'title' | 'danger'>): ChangeWords & { danger: boolean } {
  const words = Object.hasOwn(CHANGES, call.name) ? CHANGES[call.name](call.args) : null
  return { title, done: title, danger, ...words }
}

const ASKED: Record<string, string> = {
  isWorker: 'worker',
  rightToWorkWaiting: 'waiting for a check',
  targetType: 'kind',
  budgetMin: 'budget from',
  budgetMax: 'budget to',
  bbox: 'area on the map',
  range: 'period',
  query: 'words',
  path: 'page',
}

/** What a look-up asked for: "kind: person, status: open". Empty: everything. */
export function askedWords({ name, args }: Pick<ToolCall, 'name' | 'args'>): string {
  return Object.entries(args)
    .map(([key, value]) => {
      if (key === 'after') return 'the next page'
      if (key === 'first') return `${valueWords(name, value)} at most`
      const words =
        typeof value === 'boolean' || value === 'ALL'
          ? valueWords(name, value).toLowerCase()
          : (codeWords(name, key, value)?.toLowerCase() ?? valueWords(name, value))
      return `${ASKED[key] ?? spoken(key).toLowerCase()}: ${words}`
    })
    .join(', ')
}

/** A code, or a list of them, as the panel says it. Undefined for what is no code. */
function codeWords(tool: string, key: string, code: unknown): string | undefined {
  if (Array.isArray(code)) {
    const words = code.map((one) => codeWords(tool, key, one))
    return words.includes(undefined) ? undefined : words.join(', ')
  }
  // The model wrote it, so it can be anything.
  if (typeof code !== 'string') return undefined
  switch (key) {
    case 'repo':
      return { wiki: 'Wiki', marketing: 'Marketing' }[code]
    case 'range':
      return periodLabel(code as AdminOpsRange) || undefined
    case 'targetType':
      return reportTypeLabel(code as ReportTargetType)
    case 'budgetType':
      return taskBudgetTypeLabel(code as Parameters<typeof taskBudgetTypeLabel>[0])
    case 'category':
      // A task's category is free text.
      return tool === 'list_feedback' ? categoryLabel(code as FeedbackCategory) : undefined
    case 'status':
      if (tool.includes('report')) return reportStatusLabel(code as ReportStatus)
      if (tool.includes('feedback')) return feedbackStatusLabel(code as FeedbackStatus)
      return taskStatusLabel(code)
    case 'paymentMethods':
      return paymentMethodLabel(code as Parameters<typeof paymentMethodLabel>[0])
    case 'unit':
      return budgetUnitOptionLabel(code as Parameters<typeof budgetUnitOptionLabel>[0])
  }
}

/** Every argument of a change, so nothing is confirmed unseen. */
export function argRows({
  name,
  args,
}: Pick<ToolCall, 'name' | 'args'>): { label: string; value: string }[] {
  return Object.entries(args).map(([key, value]) => ({
    label: spoken(key),
    value: codeWords(name, key, value) || valueWords(name, value) || '(empty)',
  }))
}

/** `emailVerified` as "Email verified". */
function spoken(key: string): string {
  const words = key.replace(/([A-Z])/g, ' $1').toLowerCase()
  return words.charAt(0).toUpperCase() + words.slice(1)
}

function valueWords(tool: string, value: unknown): string {
  if (value === null || value === undefined) return ''
  if (typeof value === 'boolean') return value ? 'Yes' : 'No'
  if (Array.isArray(value)) return value.map((one) => valueWords(tool, one)).join(', ')
  if (typeof value === 'object') {
    return argRows({ name: tool, args: value as ToolCall['args'] })
      .map((row) => `${row.label.toLowerCase()} ${row.value}`)
      .join(', ')
  }
  const text = String(value)
  // MANUAL_PASSPORT is a code. Anything else may be what people will read.
  return /^[A-Z]+(_[A-Z]+)+$/.test(text) ? inWords(text) : text
}
