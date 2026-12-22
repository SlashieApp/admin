import { inWords } from '@/lib/dossier'
import { feedbackStatusLabel, type FeedbackStatus } from '@/lib/feedback'
import { reportStatusLabel, type ReportStatus } from '@/lib/reports'

import type { WaitingCall } from './chat'

/**
 * What each tool is called on screen (BE-174). A new admin MCP tool needs one
 * line here; a test says which one is missing.
 */

/** Tools that only read, as a line of what the agent has done. */
const LOOKUPS: Record<string, string> = {
  ops_summary: 'Read the dashboard counts',
  list_tasks: 'Searched the tasks',
  get_task: 'Read a task',
  list_task_categories: 'Read the list of categories',
  list_users: 'Searched the users',
  get_user: 'Read a person’s account',
  get_worker_history: 'Read a worker’s quotes, jobs and reviews',
  list_reports: 'Searched the reports',
  feedback_summary: 'Read the feedback counts',
  list_feedback: 'Searched the feedback',
  feedback_draft_reply: 'Read a draft reply. Nothing was sent',
  task_analytics: 'Read a task’s analytics',
  user_analytics: 'Read a person’s analytics',
  delete_plan: 'Worked out what a deletion would take. Nothing was deleted',
}

type ChangeWords = {
  title: string
  /** What comes of it, when the title does not say it all. */
  because?: string
  /** Red button. Left out: as the tool itself is marked. */
  danger?: boolean
}

/** Tools that change something, as the question on the card. */
const CHANGES: Record<string, (args: Record<string, unknown>) => ChangeWords> = {
  update_task: () => ({ title: 'Edit this task' }),
  update_user: () => ({ title: 'Edit this person’s account' }),
  set_task_suspended: ({ suspended }) =>
    suspended === false
      ? {
          title: 'Lift the suspension on this task',
          because:
            'It can appear in search again, and its quotes and bookings go on. If the poster’s account is suspended too, it stays suspended.',
          danger: false,
        }
      : {
          title: 'Suspend this task',
          because:
            'It leaves search, and its quotes and bookings are frozen until the suspension is lifted.',
        },
  set_user_disabled: ({ disabled }) =>
    disabled === false
      ? {
          title: 'Let this account back in',
          because:
            'The tasks they posted, and their quotes and bookings, go on. Tasks Slashie suspended directly stay suspended.',
          danger: false,
        }
      : {
          title: 'Disable this account',
          because:
            'It also suspends every task they posted and freezes their quotes and bookings.',
        },
  set_worker_pro: () => ({
    title: 'Give this worker Slashie Pro',
    because:
      'It works like the paid plan and does not renew. Stripe is not changed, so a worker who already pays keeps paying.',
  }),
  end_worker_pro: () => ({
    title: 'End this worker’s Slashie Pro now',
    because:
      'They go back to Free and its monthly quote limit. Stripe is not changed.',
  }),
  record_right_to_work: ({ passed }) =>
    passed === true
      ? {
          title: 'Record the right to work check as Passed',
          because:
            'Only confirm a check a person has done. The worker gets the Verified tick once their tax details are on file too.',
          danger: false,
        }
      : {
          title: 'Record the right to work check as Failed',
          because:
            'Only confirm a check a person has done. A worker who is verified by this check loses the tick.',
        },
  update_report_status: ({ status }) => ({
    title: `Mark this report as ${reportStatusLabel(status as ReportStatus) ?? status}`,
  }),
  update_feedback_status: ({ status }) => ({
    title: `Mark this feedback as ${feedbackStatusLabel(status as FeedbackStatus) ?? status}`,
  }),
  send_announcement: ({ dryRun }) =>
    dryRun === false
      ? {
          title: 'Send this announcement now',
          because:
            'It goes out at once, as a Slashie message and a push, and cannot be taken back.',
        }
      : { title: 'Try this announcement out. Nothing is sent', danger: false },
  delete_for_good: () => ({
    title: 'Delete for good',
    because:
      'The accounts and tasks go, with their quotes, bookings, conversations, reviews and files. This cannot be undone.',
  }),
}

export const TOOL_NAMES = {
  lookups: Object.keys(LOOKUPS),
  changes: Object.keys(CHANGES),
}

export function lookupWords(name: string): string {
  return Object.hasOwn(LOOKUPS, name) ? LOOKUPS[name] : name
}

/** A tool that has no words yet shows its own title. */
export function changeWords({
  call,
  title,
  danger,
}: Pick<WaitingCall, 'call' | 'title' | 'danger'>): ChangeWords & { danger: boolean } {
  const words = Object.hasOwn(CHANGES, call.name) ? CHANGES[call.name](call.args) : null
  return { title, danger, ...words }
}

/** Every argument of a change, so nothing is confirmed unseen. */
export function argRows(args: Record<string, unknown>): { label: string; value: string }[] {
  return Object.entries(args).map(([key, value]) => ({
    label: spoken(key),
    value: valueWords(value) || '(empty)',
  }))
}

/** `emailVerified` as "Email verified". */
function spoken(key: string): string {
  const words = key.replace(/([A-Z])/g, ' $1').toLowerCase()
  return words.charAt(0).toUpperCase() + words.slice(1)
}

function valueWords(value: unknown): string {
  if (value === null || value === undefined) return ''
  if (typeof value === 'boolean') return value ? 'Yes' : 'No'
  if (Array.isArray(value)) return value.map(valueWords).join(', ')
  if (typeof value === 'object') {
    return Object.entries(value)
      .map(([key, inner]) => `${spoken(key).toLowerCase()} ${valueWords(inner) || '(empty)'}`)
      .join(', ')
  }
  const text = String(value)
  // MANUAL_PASSPORT is a code. Anything else may be what people will read.
  return /^[A-Z]+(_[A-Z]+)+$/.test(text) ? inWords(text) : text
}
