import type { AdminUpdateTaskInput, AdminWorkerHistoryQuery } from '@codegen/schema'
import {
  Currency as CurrencyEnum,
  TaskBudgetType as BudgetTypeEnum,
  TaskBudgetUnit as BudgetUnitEnum,
  TaskPaymentMethod as PaymentEnum,
  TaskStatus as TaskStatusEnum,
} from '@codegen/schema'
import {
  ANNOUNCEMENT_BODY_MAX,
  ANNOUNCEMENT_COHORTS,
  ANNOUNCEMENT_DEFAULTS,
  ANNOUNCEMENT_TITLE_MAX,
  ANNOUNCEMENT_USER_IDS_MAX,
  announcementErrorMessage,
  isRefusal,
  parseAnnouncement,
  toAnnouncementInput,
  unsureSendMessage,
  type AnnouncementCohortKey,
} from '@/lib/announcement'
import {
  FEEDBACK_CATEGORIES,
  FEEDBACK_STATUSES,
  feedbackFromApi,
  toAdminFeedbacksVariables,
  type AdminFeedbacksVariables,
  type FeedbackApiPayload,
  type FeedbackCategory,
  type FeedbackRow,
  type FeedbackStatusFilter,
} from '@/lib/feedback'
import { parseBBoxParam } from '@/lib/geo'
import { openFirstPage } from '@/lib/openFirst'
import { ADMIN_OPS_RANGES, type AdminOpsRange } from '@/lib/opsRange'
import { publicTaskUrl } from '@/lib/publicLinks'
import {
  CUSTOM_UNIT_MAX,
  TASK_BUDGET_UNITS,
  normalizePaymentMethods,
} from '@/lib/taskBudget'
import {
  REPORT_STATUSES,
  REPORT_TARGET_TYPES,
  toAdminReportsVariables,
  type AdminReportsVariables,
  type ReportPage,
  type ReportRow,
  type ReportStatusFilter,
  type ReportTargetType,
} from '@/lib/reports'
import {
  passedDates,
  type RecordableMethod,
  rightToWorkCheckLabel,
  rightToWorkErrorMessage,
} from '@/lib/rightToWork'
import {
  taskSuspensionResult,
  userDisabledResult,
} from '@/lib/suspension'
import { toTaskListQueryVariables, type TaskListFilters } from '@/lib/taskList'
import { unlimitedUntil } from '@/lib/unlimited'
import { toUserListQueryVariables, type UserListFilters } from '@/lib/userList'
import {
  AdminDeleteForGood,
  AdminDeletePlan,
  AdminEndWorkerPro,
  AdminFeedbackDraftReply,
  AdminFeedbackSummary,
  AdminFeedbacks,
  AdminOpsSummary,
  AdminRecordRightToWorkCheck,
  AdminReports,
  AdminSendSystemFlash,
  AdminSetTaskSuspended,
  AdminSetUserDisabled,
  AdminSetWorkerPro,
  AdminTask,
  AdminTasks,
  AdminUpdateFeedbackStatus,
  AdminUpdateReportStatus,
  AdminUpdateTask,
  AdminUpdateUser,
  AdminUserForAssistant,
  AdminUsers,
  AdminWorkerHistory,
  PopularTaskCategories,
} from '@/graphql/operations'

import {
  argsOf,
  optBoolean,
  optDay,
  optEnum,
  optInt,
  optNumber,
  optString,
  pageSize,
  requireBoolean,
  requireConfirm,
  requireId,
  stringList,
  ToolInputError,
} from './args'
import type { AdminMcpClient } from './types'

const READ_ONLY = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
}

const EDIT = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
}

const SUSPEND = {
  readOnlyHint: false,
  destructiveHint: true,
  idempotentHint: true,
  openWorldHint: false,
}

const GRANT = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: false,
  openWorldHint: false,
}

const SEND = {
  readOnlyHint: false,
  destructiveHint: true,
  idempotentHint: false,
  openWorldHint: false,
}

const DELETE = {
  readOnlyHint: false,
  destructiveHint: true,
  idempotentHint: false,
  openWorldHint: false,
}

const DELETE_BECAUSE =
  'This deletes the accounts and tasks for good, with their quotes, bookings, conversations, reviews and files. It cannot be undone.'
const DELETE_IDS = {
  userIds: {
    type: 'array',
    items: { type: 'string' },
    maxItems: 50,
    description: 'Account ids. Every task an account posted is added to the plan.',
  },
  taskIds: {
    type: 'array',
    items: { type: 'string' },
    maxItems: 200,
    description: 'Task ids to delete on their own, whoever posted them.',
  },
}

const CONFIRM = {
  type: 'boolean',
  const: true,
  description: 'Must be true. The action is refused without it.',
}

const PAGE = {
  first: {
    type: 'integer',
    minimum: 1,
    maximum: 100,
    description: 'Page size, 1 to 100. Defaults to 25, the panel table size.',
  },
  after: {
    type: 'string',
    description: 'Cursor from the previous page (`nextCursor`). Omit for the first page.',
  },
}

const RANGES = ADMIN_OPS_RANGES.map((row) => row.value)
const TASK_STATUSES = Object.values(TaskStatusEnum)
const CURRENCIES = Object.values(CurrencyEnum)
const BUDGET_TYPES = Object.values(BudgetTypeEnum)
const BUDGET_UNITS = [...TASK_BUDGET_UNITS]
const PAYMENT_METHODS = Object.values(PaymentEnum)
const LENGTHS = ['1m', '3m', '6m', '1y', 'date', 'never'] as const
const RIGHT_TO_WORK_METHODS: RecordableMethod[] = ['SHARE_CODE', 'MANUAL_PASSPORT']
const COHORT_KEYS = ANNOUNCEMENT_COHORTS.map((row) => row.key)

export const INSTRUCTIONS =
  'Slashie admin tools. They do what the Slashie admin panel can do, through the same Apollo @admin API. Read the dashboard, tasks (quotes and bookings are on the task), users and workers, reports, and product feedback. Write only what the panel can change: god-mode task and user fields, suspend or unsuspend a task, disable or re-enable a user, give or end Slashie Pro, the result of a right to work check a person has done, report and feedback status, and announcements. Test accounts and test tasks can be deleted for good, after a plan the person has said yes to; that is never for a person’s own erase request. There is no quote or booking edit, and no feedback email. Disable, suspend, ending Pro, giving Pro, a right to work result, a delete for good, and a real announcement all need confirm: true. A worker’s share code and date of birth are never returned: a person does that check in the panel. Announcements have no send-to-everyone: dry-run first (the default).'

type ToolRun = (client: AdminMcpClient, args: unknown) => Promise<unknown>

type Tool = {
  name: string
  title: string
  description: string
  inputSchema: Record<string, unknown>
  annotations: Record<string, boolean>
  run: ToolRun
}

function schema(
  properties: Record<string, unknown>,
  required: string[] = [],
): Record<string, unknown> {
  return {
    type: 'object',
    properties,
    required,
    additionalProperties: false,
  }
}

const SUSPEND_BECAUSE =
  'Suspending freezes the task: it leaves search and its quotes and bookings stop until the suspension is lifted. Unsuspending lifts only Slashie’s suspension.'

const DISABLE_BECAUSE =
  'Disabling suspends the account, suspends every task they posted, and freezes their quotes and bookings. Re-enabling lifts that, but not tasks Slashie suspended directly. This does not delete the account.'

const END_PRO_BECAUSE =
  'This ends admin-given Slashie Pro now. The worker goes back to Free and the monthly quote limit. Stripe is not changed.'

const GIVE_PRO_BECAUSE =
  'This gives Slashie Pro, which reads like a paid plan with no auto-renew. Stripe is not changed, so a worker who already pays keeps paying.'

const RIGHT_TO_WORK_BECAUSE =
  'This records a check a person has already done: a share code they looked up on gov.uk, or a British or Irish passport they have seen. Never record a result that nobody gave you. Passed shows the Verified tick once tax details are on file too. Failed on a worker who is verified now takes the tick away, unless a new check was waiting beside a right that still stands.'

const SEND_BECAUSE =
  'This sends the announcement now. It lands in each person’s Slashie messages with a push and cannot be taken back. If this call fails or times out, do not send again blindly: it may already have gone out.'

export const ADMIN_MCP_TOOLS: Tool[] = [
  {
    name: 'ops_summary',
    title: 'Ops summary',
    description:
      'The counts on Home, from adminOpsSummary, for a UTC window (LAST_7_DAYS, LAST_30_DAYS, THIS_MONTH, LAST_MONTH; default LAST_7_DAYS), plus the PostHog numbers Home shows: product.totals, and product.dau with the visitors of every day in London, each with the day it is compared with in before (null when the month before had no such day). hiddenTasks is the number of tasks suspended by Slashie (the panel’s “Suspended by Slashie”); it is not the deprecated hidden flag. PostHog is omitted from the numbers when POSTHOG_PERSONAL_API_KEY or POSTHOG_PROJECT_ID is unset (product.configured is false).',
    inputSchema: schema({
      range: {
        type: 'string',
        enum: RANGES,
        description: 'Window. Defaults to LAST_7_DAYS.',
      },
    }),
    annotations: READ_ONLY,
    run: opsSummary,
  },
  {
    name: 'list_tasks',
    title: 'List tasks',
    description:
      'Tasks the admin panel lists (adminTasks), newest first, including suspended, cancelled, and drafts. search matches title, description, or place name, and a 24-character hex id also matches the task id. suspended filters any suspension (Slashie or the poster’s account). category is one open-text category. poster matches the poster’s email, profile name, or id. Job completion is on the booking, not the task status. This does not apply the panel’s column sort. Pass after from nextCursor for the next page.',
    inputSchema: schema({
      search: { type: 'string', description: 'Title, description, place, or task id.' },
      status: { type: 'string', enum: TASK_STATUSES },
      suspended: {
        type: 'boolean',
        description: 'True: suspended for any reason. False: not suspended. Omit for both.',
      },
      category: { type: 'string' },
      poster: { type: 'string', description: 'Poster email, name, or user id.' },
      budgetMin: { type: 'number' },
      budgetMax: { type: 'number' },
      budgetType: { type: 'string', enum: BUDGET_TYPES },
      from: { type: 'string', description: 'Created on or after this YYYY-MM-DD (UTC).' },
      to: { type: 'string', description: 'Created on or before this YYYY-MM-DD (UTC).' },
      bbox: {
        type: 'string',
        description: 'Map viewport as swLat,swLng,neLat,neLng.',
      },
      ...PAGE,
    }),
    annotations: READ_ONLY,
    run: listTasks,
  },
  {
    name: 'get_task',
    title: 'Get a task',
    description:
      'One task dossier (adminTask): the task, poster, workers, quotes, bookings (orders), and activity. publicUrl is the live Slashie page. Quotes and bookings are read-only; the panel has no mutation that edits them. A suspended task is frozen, not deleted. Throws TASK_NOT_FOUND when the id is unknown.',
    inputSchema: schema(
      { id: { type: 'string', description: 'Task id.' } },
      ['id'],
    ),
    annotations: READ_ONLY,
    run: getTask,
  },
  {
    name: 'list_task_categories',
    title: 'List task categories',
    description:
      'Category suggestions from popularTaskCategories. Categories are free text (a task has 1 to 10); this is the same suggestion list as the Tasks filter, not a fixed enum.',
    inputSchema: schema({
      first: {
        type: 'integer',
        minimum: 1,
        maximum: 100,
        description: 'How many. Defaults to 30, the panel’s suggestion list.',
      },
    }),
    annotations: READ_ONLY,
    run: listCategories,
  },
  {
    name: 'list_users',
    title: 'List users',
    description:
      'People the admin panel lists (adminUsers), newest first. Workers are users: pass isWorker true for the Worker filter. search matches name or email, and a 24-character hex id also matches the user id. rightToWorkWaiting true lists only workers whose right to work waits for a check, longest wait first; worker.verification.rightToWork.pendingMethod says which kind: SHARE_CODE, or MANUAL_PASSPORT for a British or Irish passport a person checks by hand. Does not apply the panel’s column sort.',
    inputSchema: schema({
      search: { type: 'string' },
      disabled: { type: 'boolean', description: 'True: disabled accounts only. False: enabled only.' },
      isWorker: { type: 'boolean', description: 'True: workers only. False: people who are not workers.' },
      rightToWorkWaiting: {
        type: 'boolean',
        description: 'True: only workers whose right to work waits for a check.',
      },
      from: { type: 'string', description: 'Joined on or after YYYY-MM-DD (UTC).' },
      to: { type: 'string', description: 'Joined on or before YYYY-MM-DD (UTC).' },
      ...PAGE,
    }),
    annotations: READ_ONLY,
    run: listUsers,
  },
  {
    name: 'get_user',
    title: 'Get a user',
    description:
      'One person (adminUsers by id), including their worker profile when they have one, Slashie Pro (membership and adminPro), and tasks they posted. For a worker: how finished the profile is (publishState, profileGaps, setupProgress) and their checks (verification): the right to work status, how it is checked (method) and what waits for a check now (pendingMethod), whether tax details are on file, and what is missing. The share code and the date of birth are never returned. For quotes, jobs and reviews use get_worker_history. The user id is not the worker profile id.',
    inputSchema: schema(
      { id: { type: 'string', description: 'User id.' } },
      ['id'],
    ),
    annotations: READ_ONLY,
    run: getUser,
  },
  {
    name: 'get_worker_history',
    title: 'Get a worker’s history',
    description:
      'A worker’s quotes (every status, withdrawn and closed ones included, each with its task), finished jobs, and public reviews, newest first. quotesSentCount leaves withdrawn quotes out, so it can be lower than the quotes listed. Pass the user id, not the worker profile id.',
    inputSchema: schema(
      {
        userId: { type: 'string', description: 'User id, not the worker profile id.' },
        first: {
          type: 'integer',
          minimum: 1,
          maximum: 100,
          description: 'How many of each. Defaults to 20.',
        },
      },
      ['userId'],
    ),
    annotations: READ_ONLY,
    run: getWorkerHistory,
  },
  {
    name: 'list_reports',
    title: 'List reports',
    description:
      'Trust-and-safety inbox (adminReports). Every type is listed by default (TASK, WORKER, USER, REVIEW, MESSAGE), matching the panel. Pass one targetType to narrow it. id reads one report. about is a user id: only reports about that person, which means their account, their worker profile, the tasks they posted, and the reviews and messages they wrote. When status is omitted, open reports are listed first, as in the inbox. Setting a status here does not happen in this tool.',
    inputSchema: schema({
      id: {
        type: 'string',
        description: 'Report id. Reads that one, and leaves the other arguments aside.',
      },
      status: { type: 'string', enum: [...REPORT_STATUSES, 'ALL'] },
      targetType: { type: 'string', enum: [...REPORT_TARGET_TYPES, 'ALL'] },
      about: { type: 'string', description: 'User id. Only reports about this person.' },
      ...PAGE,
    }),
    annotations: READ_ONLY,
    run: listReports,
  },
  {
    name: 'feedback_summary',
    title: 'Feedback summary',
    description: 'Point-in-time product-feedback counts (adminFeedbackSummary). Distinct from trust reports.',
    inputSchema: schema({}),
    annotations: READ_ONLY,
    run: feedbackSummary,
  },
  {
    name: 'list_feedback',
    title: 'List feedback',
    description:
      'Product-feedback inbox (adminFeedbacks). id reads one message. When status is omitted, open items are listed first. This does not send a reply.',
    inputSchema: schema({
      id: {
        type: 'string',
        description: 'Feedback id. Reads that one, and leaves the other arguments aside.',
      },
      status: { type: 'string', enum: [...FEEDBACK_STATUSES, 'ALL'] },
      category: { type: 'string', enum: [...FEEDBACK_CATEGORIES, 'ALL'] },
      email: { type: 'string', description: 'Only feedback left with this email address.' },
      ...PAGE,
    }),
    annotations: READ_ONLY,
    run: listFeedback,
  },
  {
    name: 'feedback_draft_reply',
    title: 'Feedback draft reply',
    description:
      'The templated reply for one feedback item (adminFeedbackDraftReply): subject and body. Does not send email. The panel only copies it.',
    inputSchema: schema(
      { id: { type: 'string', description: 'Feedback id.' } },
      ['id'],
    ),
    annotations: READ_ONLY,
    run: feedbackDraft,
  },
  {
    name: 'task_analytics',
    title: 'Task analytics',
    description:
      'PostHog events for one task over the last 30 days, the same query as the task page Analytics section (properties.task_id and properties.taskId). Returns configured: false when PostHog is unset.',
    inputSchema: schema(
      { taskId: { type: 'string', description: 'Task id.' } },
      ['taskId'],
    ),
    annotations: READ_ONLY,
    run: taskAnalytics,
  },
  {
    name: 'user_analytics',
    title: 'User analytics',
    description:
      'PostHog events for one person over the last 30 days, the same query as the user page. Pass email as well as userId when you have it: the panel matches distinct_id to the user id and then the email. Returns configured: false when PostHog is unset.',
    inputSchema: schema(
      {
        userId: { type: 'string', description: 'User id.' },
        email: { type: 'string', description: 'Account email, when known.' },
      },
      ['userId'],
    ),
    annotations: READ_ONLY,
    run: userAnalytics,
  },
  {
    name: 'delete_plan',
    title: 'Plan a delete of test data',
    description:
      'What delete_for_good would remove (adminDeletePlan). Changes nothing. Give account ids and/or task ids: the plan answers every account and task that would go (tasks the accounts posted are added), a count per kind of record (worker profiles, quotes, bookings, invitations, conversations, messages, reviews, reports, feedback, saved workers, blocks, push tokens), blockingTaskIds, and a token. blockingTaskIds are tasks outside the plan where one of the accounts has a quote or a booking; while there are any, the delete is refused. Staff accounts are refused (DELETE_STAFF_REFUSED).',
    inputSchema: schema(DELETE_IDS, []),
    annotations: READ_ONLY,
    run: deletePlan,
  },
  {
    name: 'update_task',
    title: 'Update a task',
    description:
      'God-mode task edit (adminUpdateTask). Only the fields you send change: title, description, categories (1 to 10 strings; replaces the whole list), status (DRAFT, OPEN, AWARDED, CANCELLED), location, and budget. Omitting a field leaves it. Does not suspend the task (use set_task_suspended) and rejects the deprecated hidden flag. CANCELLED is a status the panel’s edit form can set; it is not a deletion. Location needs lat, lng, and name; address defaults to the name, as on the form. Budget amount must be greater than 0, with currency and unit (TOTAL is a price for the whole job); unit CUSTOM also needs customUnit, the poster’s own words, 1 to 30 characters. A task with an open budget has no budget, and this tool cannot open or close one. paymentMethods replaces the whole list of methods the task accepts (CASH, BANK_TRANSFER, CARD; at least one).',
    inputSchema: schema(
      {
        id: { type: 'string', description: 'Task id.' },
        title: { type: 'string' },
        description: { type: 'string' },
        categories: {
          type: 'array',
          items: { type: 'string' },
          minItems: 1,
          maxItems: 10,
        },
        status: { type: 'string', enum: TASK_STATUSES },
        location: {
          type: 'object',
          properties: {
            lat: { type: 'number' },
            lng: { type: 'number' },
            name: { type: 'string' },
            address: { type: 'string' },
          },
          required: ['lat', 'lng', 'name'],
          additionalProperties: false,
        },
        budget: {
          type: 'object',
          properties: {
            amount: { type: 'number', exclusiveMinimum: 0 },
            currency: { type: 'string', enum: CURRENCIES },
            unit: { type: 'string', enum: BUDGET_UNITS },
            customUnit: {
              type: 'string',
              minLength: 1,
              maxLength: CUSTOM_UNIT_MAX,
              description: 'Only with unit CUSTOM, for example "per room".',
            },
          },
          required: ['amount', 'currency', 'unit'],
          additionalProperties: false,
        },
        paymentMethods: {
          type: 'array',
          items: { type: 'string', enum: PAYMENT_METHODS },
          minItems: 1,
          uniqueItems: true,
          description: 'Every method the task accepts. Replaces the whole list.',
        },
      },
      ['id'],
    ),
    annotations: EDIT,
    run: updateTask,
  },
  {
    name: 'set_task_suspended',
    title: 'Suspend or unsuspend a task',
    description: `Suspend a task by Slashie, or lift that suspension (adminSetTaskSuspended). ${SUSPEND_BECAUSE} A poster-account suspension is left in place. The task is frozen, not deleted. Needs confirm: true.`,
    inputSchema: schema(
      {
        id: { type: 'string', description: 'Task id.' },
        suspended: {
          type: 'boolean',
          description: 'True suspends by Slashie. False lifts only that suspension.',
        },
        confirm: CONFIRM,
      },
      ['id', 'suspended', 'confirm'],
    ),
    annotations: SUSPEND,
    run: setTaskSuspended,
  },
  {
    name: 'update_user',
    title: 'Update a user',
    description:
      'God-mode user edit (adminUpdateUser). Safe fields only, and only the ones you send: name, contactNumber, emailVerified, phoneVerified. An empty name or contact number clears it. Does not change the email address, the password, or whether the account is disabled (use set_user_disabled).',
    inputSchema: schema(
      {
        id: { type: 'string', description: 'User id.' },
        name: { type: 'string', description: 'Display name. Empty clears it.' },
        contactNumber: {
          type: 'string',
          description:
            'A UK number, or one of another country with its +. Another number, or an empty one, is no longer verified. Empty clears it.',
        },
        emailVerified: { type: 'boolean' },
        phoneVerified: { type: 'boolean' },
      },
      ['id'],
    ),
    annotations: EDIT,
    run: updateUser,
  },
  {
    name: 'set_user_disabled',
    title: 'Disable or re-enable a user',
    description: `Disable (suspend) or re-enable a marketplace account (adminSetUserDisabled). ${DISABLE_BECAUSE} Needs confirm: true.`,
    inputSchema: schema(
      {
        id: { type: 'string', description: 'User id.' },
        disabled: {
          type: 'boolean',
          description: 'True disables the account. False re-enables it.',
        },
        confirm: CONFIRM,
      },
      ['id', 'disabled', 'confirm'],
    ),
    annotations: SUSPEND,
    run: setUserDisabled,
  },
  {
    name: 'set_worker_pro',
    title: 'Give Slashie Pro',
    description: `Give a worker Slashie Pro (adminSetWorkerPro), the same control as the user page. ${GIVE_PRO_BECAUSE} length is 1m, 3m, 6m, 1y, date (pass date as YYYY-MM-DD, ending at the end of that day), or never. Replaces any earlier admin grant. Pass the user id, not the worker profile id. Needs confirm: true. The API rejects NOT_A_WORKER and INVALID_PRO_UNTIL.`,
    inputSchema: schema(
      {
        userId: { type: 'string', description: 'User id, not the worker profile id.' },
        length: { type: 'string', enum: LENGTHS },
        date: {
          type: 'string',
          description: 'YYYY-MM-DD. Required when length is date.',
        },
        confirm: CONFIRM,
      },
      ['userId', 'length', 'confirm'],
    ),
    annotations: GRANT,
    run: setWorkerPro,
  },
  {
    name: 'end_worker_pro',
    title: 'End Slashie Pro',
    description: `End admin-given Slashie Pro now (adminEndWorkerPro). ${END_PRO_BECAUSE} A no-op when there is none. Pass the user id, not the worker profile id. Needs confirm: true.`,
    inputSchema: schema(
      {
        userId: { type: 'string', description: 'User id, not the worker profile id.' },
        confirm: CONFIRM,
      },
      ['userId', 'confirm'],
    ),
    annotations: SUSPEND,
    run: endWorkerPro,
  },
  {
    name: 'record_right_to_work',
    title: 'Record a right to work check',
    description: `Record Passed or Failed for a worker’s right to work (adminRecordRightToWorkCheck), the same control as the user page. ${RIGHT_TO_WORK_BECAUSE} method says which check it was: SHARE_CODE needs a share code waiting; MANUAL_PASSPORT works when the worker asked for a passport check or when nothing is waiting, and is refused while a share code waits. endsOn and recheckOn are only for a right gov.uk shows with a time limit: leave them out for a British or Irish passport, even one that has run out. Pass the user id, not the worker profile id. Needs confirm: true.`,
    inputSchema: schema(
      {
        userId: { type: 'string', description: 'User id, not the worker profile id.' },
        method: { type: 'string', enum: RIGHT_TO_WORK_METHODS },
        passed: { type: 'boolean', description: 'True: Passed. False: Failed.' },
        endsOn: {
          type: 'string',
          description: 'YYYY-MM-DD. The last day of a time-limited right. Only with passed: true.',
        },
        recheckOn: {
          type: 'string',
          description:
            'YYYY-MM-DD. When to ask for a new check. Needs endsOn. Defaults to 30 days before it.',
        },
        confirm: CONFIRM,
      },
      ['userId', 'method', 'passed', 'confirm'],
    ),
    annotations: SUSPEND,
    run: recordRightToWork,
  },
  {
    name: 'update_report_status',
    title: 'Update report status',
    description:
      'Set a trust-and-safety report’s status (adminUpdateReportStatus): OPEN, REVIEWED, ACTIONED, or DISMISSED. Does not delete the report or the reported task, user, worker, review, or message, and does not suspend anyone by itself.',
    inputSchema: schema(
      {
        id: { type: 'string', description: 'Report id.' },
        status: { type: 'string', enum: REPORT_STATUSES },
      },
      ['id', 'status'],
    ),
    annotations: EDIT,
    run: updateReportStatus,
  },
  {
    name: 'update_feedback_status',
    title: 'Update feedback status',
    description:
      'Set a product-feedback item’s status (adminUpdateFeedbackStatus): OPEN, REVIEWED, REPLIED, or DISMISSED. Does not send the draft reply or any email.',
    inputSchema: schema(
      {
        id: { type: 'string', description: 'Feedback id.' },
        status: { type: 'string', enum: FEEDBACK_STATUSES },
      },
      ['id', 'status'],
    ),
    annotations: EDIT,
    run: updateFeedbackStatus,
  },
  {
    name: 'delete_for_good',
    title: 'Delete test data for good',
    description: `Delete test accounts and test tasks for good (adminDeleteForGood). ${DELETE_BECAUSE} Run delete_plan first, show the person the plan, and only call this when they have said yes to that plan: pass the same userIds and taskIds, the plan’s token, and confirm: true. The API deletes only when the token still matches, so a plan that changed is refused (DELETE_PLAN_CHANGED): run delete_plan again. For test data only, not for a person’s own erase request: nothing is added to the blocked contacts, and Stripe, PostHog and Apple are not touched. Staff accounts are refused.`,
    inputSchema: schema(
      {
        ...DELETE_IDS,
        token: { type: 'string', description: 'The token delete_plan answered.' },
        confirm: CONFIRM,
      },
      ['token', 'confirm'],
    ),
    annotations: DELETE,
    run: deleteForGood,
  },
  {
    name: 'send_announcement',
    title: 'Send an announcement',
    description: `Send a Slashie announcement (adminSendSystemFlash), the same two-step control as the Announcements page. Title up to ${ANNOUNCEMENT_TITLE_MAX} characters, message up to ${ANNOUNCEMENT_BODY_MAX}, optional https image. Audience is user ids (up to ${ANNOUNCEMENT_USER_IDS_MAX}) and/or cohorts (${ANNOUNCEMENT_COHORTS.map((row) => `${row.key} (${row.label})`).join(', ')}). There is no send-to-everyone. dryRun defaults to true: nothing is sent, and an audit row is still written. A live send (dryRun: false) needs confirm: true. It checks recipients first and sends only when the count is above 0. ${SEND_BECAUSE}`,
    inputSchema: schema(
      {
        title: { type: 'string' },
        body: { type: 'string' },
        imageUrl: {
          type: 'string',
          description: 'Optional https image. Omit or leave empty for none.',
        },
        userIds: {
          type: 'array',
          items: { type: 'string' },
          description: `Up to ${ANNOUNCEMENT_USER_IDS_MAX} user ids.`,
        },
        cohortKeys: {
          type: 'array',
          items: { type: 'string', enum: COHORT_KEYS },
        },
        dryRun: {
          type: 'boolean',
          description: 'Defaults to true. False sends, and then confirm must be true.',
        },
        confirm: CONFIRM,
      },
      ['title', 'body'],
    ),
    annotations: SEND,
    run: sendAnnouncement,
  },
]

const TOOLS_BY_NAME = new Map(ADMIN_MCP_TOOLS.map((tool) => [tool.name, tool]))

export function toolList() {
  return ADMIN_MCP_TOOLS.map((tool) => ({
    name: tool.name,
    title: tool.title,
    description: tool.description,
    inputSchema: tool.inputSchema,
    annotations: tool.annotations,
  }))
}

export class ProtocolError extends Error {
  readonly code: number

  constructor(code: number, message: string) {
    super(message)
    this.name = 'ProtocolError'
    this.code = code
  }
}

export async function callTool(
  client: AdminMcpClient,
  name: string,
  args: unknown,
): Promise<Record<string, unknown>> {
  const tool = TOOLS_BY_NAME.get(name)
  if (!tool) {
    throw new ProtocolError(-32602, `Slashie's admin MCP has no tool ${name}.`)
  }
  try {
    const value = await tool.run(client, args)
    return {
      content: [{ type: 'text', text: JSON.stringify(value, null, 2) }],
      structuredContent: value,
      isError: false,
    }
  } catch (error) {
    const message =
      error instanceof Error && error.message.trim()
        ? error.message
        : 'Something went wrong'
    return {
      content: [{ type: 'text', text: message }],
      isError: true,
    }
  }
}

async function opsSummary(client: AdminMcpClient, args: unknown) {
  const record = argsOf(args, ['range'])
  const range = optEnum(record, 'range', RANGES) ?? 'LAST_7_DAYS'
  const [ops, product] = await Promise.all([
    loadOps(client, range),
    client.dashboardProduct(range),
  ])
  return {
    range,
    ops: ops.ops,
    opsError: ops.opsError,
    suspendedBySlashie: ops.ops?.hiddenTasks ?? null,
    product,
  }
}

async function loadOps(client: AdminMcpClient, range: AdminOpsRange) {
  try {
    const data = await client.graphql<{
      adminOpsSummary: { hiddenTasks: number } | null
    }>(AdminOpsSummary, { range })
    if (!data.adminOpsSummary) {
      throw new Error('adminOpsSummary returned nothing')
    }
    return { ops: data.adminOpsSummary, opsError: null }
  } catch (error) {
    return {
      ops: null,
      opsError: error instanceof Error ? error.message : 'Failed to load ops summary',
    }
  }
}

async function listTasks(client: AdminMcpClient, args: unknown) {
  const record = argsOf(args, [
    'search',
    'status',
    'suspended',
    'category',
    'poster',
    'budgetMin',
    'budgetMax',
    'budgetType',
    'from',
    'to',
    'bbox',
    'first',
    'after',
  ])
  const suspended = optBoolean(record, 'suspended')
  const bboxRaw = optString(record, 'bbox')
  const bbox = bboxRaw ? parseBBoxParam(bboxRaw) : null
  if (bboxRaw && !bbox) {
    throw new ToolInputError('bbox must be swLat,swLng,neLat,neLng.')
  }
  const filters: TaskListFilters = {
    q: optString(record, 'search'),
    status: optEnum(record, 'status', TASK_STATUSES) ?? 'ALL',
    suspended: suspended === true ? 'yes' : suspended === false ? 'no' : 'all',
    category: optString(record, 'category'),
    poster: optString(record, 'poster'),
    budgetMin: optNumber(record, 'budgetMin') ?? null,
    budgetMax: optNumber(record, 'budgetMax') ?? null,
    budgetType: optEnum(record, 'budgetType', BUDGET_TYPES) ?? 'ALL',
    from: optDay(record, 'from'),
    to: optDay(record, 'to'),
    bbox,
    view: 'list',
    after: optString(record, 'after'),
    first: pageSize(record),
    sort: '',
    dir: 'desc',
  }
  const data = await client.graphql<{
    adminTasks: { items: unknown[]; nextCursor?: string | null }
  }>(AdminTasks, toTaskListQueryVariables(filters))
  return {
    items: data.adminTasks?.items ?? [],
    nextCursor: data.adminTasks?.nextCursor ?? null,
  }
}

async function getTask(client: AdminMcpClient, args: unknown) {
  const id = requireId(argsOf(args, ['id']))
  const data = await client.graphql<{ adminTask: unknown }>(AdminTask, { id })
  if (!data.adminTask) throw new Error('adminTask returned nothing')
  return { publicUrl: publicTaskUrl(id), dossier: data.adminTask }
}

async function listCategories(client: AdminMcpClient, args: unknown) {
  const record = argsOf(args, ['first'])
  const first = optInt(record, 'first', { min: 1, max: 100 }) ?? 30
  // Not an `@admin` operation: Apollo refuses an AI key on it, so no key is sent.
  const data = await client.publicGraphql<{ popularTaskCategories: string[] }>(
    PopularTaskCategories,
    { first },
  )
  return { categories: data.popularTaskCategories ?? [] }
}

async function listUsers(client: AdminMcpClient, args: unknown) {
  const record = argsOf(args, [
    'search',
    'disabled',
    'isWorker',
    'rightToWorkWaiting',
    'from',
    'to',
    'first',
    'after',
  ])
  const disabled = optBoolean(record, 'disabled')
  const isWorker = optBoolean(record, 'isWorker')
  const filters: UserListFilters = {
    q: optString(record, 'search'),
    disabled: disabled === true ? 'yes' : disabled === false ? 'no' : 'all',
    worker: isWorker === true ? 'yes' : isWorker === false ? 'no' : 'all',
    check: optBoolean(record, 'rightToWorkWaiting') ? 'waiting' : 'all',
    from: optDay(record, 'from'),
    to: optDay(record, 'to'),
    after: optString(record, 'after'),
    first: pageSize(record),
    sort: '',
    dir: 'desc',
  }
  const data = await client.graphql<{
    adminUsers: { items: unknown[]; nextCursor?: string | null }
  }>(AdminUsers, toUserListQueryVariables(filters))
  return {
    items: data.adminUsers?.items ?? [],
    nextCursor: data.adminUsers?.nextCursor ?? null,
  }
}

async function getUser(client: AdminMcpClient, args: unknown) {
  const id = requireId(argsOf(args, ['id']))
  const data = await client.graphql<{
    adminUsers: { items: unknown[] }
  }>(AdminUserForAssistant, { id })
  const user = data.adminUsers?.items?.[0]
  if (!user) throw new Error('User not found.')
  return { user }
}

async function getWorkerHistory(client: AdminMcpClient, args: unknown) {
  const record = argsOf(args, ['userId', 'first'])
  const userId = requireId(record, 'userId')
  const first = optInt(record, 'first', { min: 1, max: 100 }) ?? 20
  const data = await client.graphql<AdminWorkerHistoryQuery>(AdminWorkerHistory, {
    id: userId,
    first,
  })
  const user = data.adminUsers?.items?.[0]
  if (!user) throw new Error('User not found.')
  const worker = user.worker
  if (!worker) throw new Error('This user is not a worker.')
  return {
    userId: user.id,
    workerId: worker.id,
    quotesSentCount: worker.quotesSentCount,
    quotes: worker.adminQuotes,
    completedJobsCount: worker.completedJobsCount,
    jobs: worker.completedJobs,
    ratingSummary: worker.ratingSummary,
    // The API answers every review; the page size applies to all three lists.
    reviewsCount: worker.reviews.length,
    reviews: worker.reviews.slice(0, first),
  }
}

async function listReports(client: AdminMcpClient, args: unknown) {
  const record = argsOf(args, ['id', 'status', 'targetType', 'about', 'first', 'after'])
  const read = async (variables: AdminReportsVariables): Promise<ReportPage> => {
    const data = await client.graphql<{ adminReports?: ReportPage }>(AdminReports, variables)
    return data.adminReports ?? { items: [] }
  }
  const id = optString(record, 'id')
  if (id) return { id, items: (await read({ id, first: 1 })).items, nextCursor: null }

  const status =
    optEnum<ReportStatusFilter>(record, 'status', [...REPORT_STATUSES, 'ALL']) ??
    'ALL'
  const targetType =
    optEnum<ReportTargetType | 'ALL'>(record, 'targetType', [
      ...REPORT_TARGET_TYPES,
      'ALL',
    ]) ?? 'ALL'
  const about = optString(record, 'about') || null
  const page = await openFirstPage<ReportRow, ReportStatusFilter>(
    (input) => read(toAdminReportsVariables({ ...input, targetType, about })),
    { status, after: optString(record, 'after'), first: pageSize(record) },
  )
  return { status, targetType, ...page }
}

async function feedbackSummary(client: AdminMcpClient, args: unknown) {
  argsOf(args, [])
  const data = await client.graphql<{ adminFeedbackSummary: unknown }>(
    AdminFeedbackSummary,
  )
  if (!data.adminFeedbackSummary) {
    throw new Error('adminFeedbackSummary returned nothing')
  }
  return { summary: data.adminFeedbackSummary }
}

async function listFeedback(client: AdminMcpClient, args: unknown) {
  const record = argsOf(args, ['id', 'status', 'category', 'email', 'first', 'after'])
  const read = async (variables: AdminFeedbacksVariables) => {
    const data = await client.graphql<{
      adminFeedbacks?: {
        items: FeedbackApiPayload[]
        nextCursor?: string | null
      }
    }>(AdminFeedbacks, variables)
    return {
      items: (data.adminFeedbacks?.items ?? []).map(feedbackFromApi),
      nextCursor: data.adminFeedbacks?.nextCursor,
    }
  }
  const id = optString(record, 'id')
  if (id) return { id, items: (await read({ id, first: 1 })).items, nextCursor: null }

  const status =
    optEnum<FeedbackStatusFilter>(record, 'status', [
      ...FEEDBACK_STATUSES,
      'ALL',
    ]) ?? 'ALL'
  const category =
    optEnum<FeedbackCategory | 'ALL'>(record, 'category', [
      ...FEEDBACK_CATEGORIES,
      'ALL',
    ]) ?? 'ALL'
  const email = optString(record, 'email') || null
  const page = await openFirstPage<FeedbackRow, FeedbackStatusFilter>(
    (input) => read(toAdminFeedbacksVariables({ ...input, category, email })),
    { status, after: optString(record, 'after'), first: pageSize(record) },
  )
  return { status, category, ...page }
}

async function feedbackDraft(client: AdminMcpClient, args: unknown) {
  const id = requireId(argsOf(args, ['id']))
  const data = await client.graphql<{
    adminFeedbackDraftReply: { subject: string; bodyText: string; bodyHtml?: string | null } | null
  }>(AdminFeedbackDraftReply, { id })
  if (!data.adminFeedbackDraftReply) {
    throw new Error('adminFeedbackDraftReply returned no draft')
  }
  return { draft: data.adminFeedbackDraftReply, sent: false }
}

async function taskAnalytics(client: AdminMcpClient, args: unknown) {
  const taskId = requireId(argsOf(args, ['taskId']), 'taskId')
  return client.taskAnalytics(taskId)
}

async function userAnalytics(client: AdminMcpClient, args: unknown) {
  const record = argsOf(args, ['userId', 'email'])
  const userId = requireId(record, 'userId')
  const email = optString(record, 'email')
  return client.personAnalytics({ userId, email: email || null })
}

async function updateTask(client: AdminMcpClient, args: unknown) {
  const record = argsOf(args, [
    'id',
    'title',
    'description',
    'categories',
    'status',
    'location',
    'budget',
    'paymentMethods',
  ])
  const id = requireId(record)
  const input: AdminUpdateTaskInput = {}
  if ('title' in record) {
    const title = optString(record, 'title')
    if (!title) throw new ToolInputError('Enter a title.')
    input.title = title
  }
  if ('description' in record) input.description = optString(record, 'description')
  if ('categories' in record) input.categories = readCategories(record.categories)
  if ('status' in record) {
    const status = optEnum(record, 'status', TASK_STATUSES)
    if (status) input.status = status
  }
  if ('location' in record) input.location = readLocation(record.location)
  if ('budget' in record) input.budget = readBudget(record.budget)
  if ('paymentMethods' in record) {
    input.paymentMethods = readPaymentMethods(record.paymentMethods)
  }
  if (Object.keys(input).length === 0) {
    throw new ToolInputError('Provide a field to change.')
  }
  const data = await client.graphql<{ adminUpdateTask: unknown }>(AdminUpdateTask, {
    id,
    input,
  })
  if (!data.adminUpdateTask) throw new Error('adminUpdateTask returned no task')
  return { task: data.adminUpdateTask }
}

function readCategories(value: unknown): string[] {
  const categories = stringList(value, 'categories')
  if (categories.length < 1 || categories.length > 10) {
    throw new ToolInputError('Enter 1 to 10 categories.')
  }
  return categories
}

function readLocation(value: unknown): NonNullable<AdminUpdateTaskInput['location']> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new ToolInputError('location must be an object.')
  }
  const record = value as Record<string, unknown>
  for (const key of Object.keys(record)) {
    if (!['lat', 'lng', 'name', 'address'].includes(key)) {
      throw new ToolInputError(`Unknown argument "location.${key}".`)
    }
  }
  const lat = optNumber(record, 'lat')
  const lng = optNumber(record, 'lng')
  if (lat === undefined || lng === undefined) {
    throw new ToolInputError('location needs lat and lng.')
  }
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    throw new ToolInputError('location lat/lng is out of range.')
  }
  const name = optString(record, 'name')
  if (!name) throw new ToolInputError('Enter a place name.')
  const address = 'address' in record ? optString(record, 'address') : name
  if (!address) throw new ToolInputError('Enter an address.')
  return { lat, lng, name, address }
}

function readBudget(value: unknown): NonNullable<AdminUpdateTaskInput['budget']> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new ToolInputError('budget must be an object.')
  }
  const record = value as Record<string, unknown>
  for (const key of Object.keys(record)) {
    if (!['amount', 'currency', 'unit', 'customUnit'].includes(key)) {
      throw new ToolInputError(`Unknown argument "budget.${key}".`)
    }
  }
  const amount = optNumber(record, 'amount')
  if (amount === undefined || !(amount > 0)) {
    throw new ToolInputError('Budget amount must be greater than 0.')
  }
  const currency = optEnum(record, 'currency', CURRENCIES)
  const unit = optEnum(record, 'unit', BUDGET_UNITS)
  if (!currency || !unit) {
    throw new ToolInputError('budget needs currency and unit.')
  }
  const customUnit = optString(record, 'customUnit')
  if (unit !== BudgetUnitEnum.Custom) {
    if (customUnit) {
      throw new ToolInputError('budget.customUnit only goes with unit CUSTOM.')
    }
    return { amount, currency, unit }
  }
  if (!customUnit || customUnit.length > CUSTOM_UNIT_MAX || /[\r\n]/.test(customUnit)) {
    throw new ToolInputError(
      `Unit CUSTOM needs budget.customUnit: 1 to ${CUSTOM_UNIT_MAX} characters on one line.`,
    )
  }
  return { amount, currency, unit, customUnit }
}

function readPaymentMethods(
  value: unknown,
): NonNullable<AdminUpdateTaskInput['paymentMethods']> {
  const asked = stringList(value, 'paymentMethods')
  const unknown = asked.find(
    (method) => !(PAYMENT_METHODS as readonly string[]).includes(method),
  )
  if (unknown) {
    throw new ToolInputError(
      `paymentMethods must be any of ${PAYMENT_METHODS.join(', ')}.`,
    )
  }
  const methods = normalizePaymentMethods(asked)
  if (methods.length === 0) {
    throw new ToolInputError('Give at least one payment method.')
  }
  return methods
}

function readDeleteInput(record: Record<string, unknown>): {
  userIds: string[]
  taskIds: string[]
} {
  const userIds = [...new Set(stringList(record.userIds, 'userIds'))]
  const taskIds = [...new Set(stringList(record.taskIds, 'taskIds'))]
  if (userIds.length === 0 && taskIds.length === 0) {
    throw new ToolInputError('Give at least one account id or task id.')
  }
  if (userIds.length > 50 || taskIds.length > 200) {
    throw new ToolInputError('At most 50 accounts and 200 tasks in one call.')
  }
  return { userIds, taskIds }
}

async function deletePlan(client: AdminMcpClient, args: unknown) {
  const record = argsOf(args, ['userIds', 'taskIds'])
  const input = readDeleteInput(record)
  const data = await client.graphql<{
    adminDeletePlan: { blockingTaskIds: string[] } | null
  }>(AdminDeletePlan, { input })
  const plan = data.adminDeletePlan
  if (!plan) throw new Error('adminDeletePlan returned no plan')
  return {
    plan,
    message:
      plan.blockingTaskIds.length > 0
        ? 'Nothing was deleted. This plan cannot run: an account in it has a quote or a booking on the tasks in blockingTaskIds. Add those tasks, or drop the account.'
        : 'Nothing was deleted. Show the person this plan and ask before calling delete_for_good with its token.',
  }
}

async function deleteForGood(client: AdminMcpClient, args: unknown) {
  const record = argsOf(args, ['userIds', 'taskIds', 'token', 'confirm'])
  requireConfirm(record, DELETE_BECAUSE)
  const token = optString(record, 'token')
  if (!token) throw new ToolInputError('Pass the token delete_plan answered.')
  const input = readDeleteInput(record)
  const data = await client.graphql<{ adminDeleteForGood: unknown }>(
    AdminDeleteForGood,
    { input, token },
  )
  if (!data.adminDeleteForGood) {
    throw new Error('adminDeleteForGood returned no result')
  }
  return { deleted: data.adminDeleteForGood, message: 'Deleted for good.' }
}

async function setTaskSuspended(client: AdminMcpClient, args: unknown) {
  const record = argsOf(args, ['id', 'suspended', 'confirm'])
  const suspended = requireBoolean(record, 'suspended')
  requireConfirm(record, SUSPEND_BECAUSE)
  const id = requireId(record)
  const data = await client.graphql<{
    adminSetTaskSuspended: { suspension?: { bySlashie: boolean; posterSuspended: boolean } | null }
  }>(AdminSetTaskSuspended, { id, suspended })
  const task = data.adminSetTaskSuspended
  if (!task) throw new Error('adminSetTaskSuspended returned no task')
  return { task, message: taskSuspensionResult(suspended, task.suspension) }
}

async function updateUser(client: AdminMcpClient, args: unknown) {
  const record = argsOf(args, [
    'id',
    'name',
    'contactNumber',
    'emailVerified',
    'phoneVerified',
  ])
  const id = requireId(record)
  const input: {
    name?: string
    contactNumber?: string
    emailVerified?: boolean
    phoneVerified?: boolean
  } = {}
  // An empty text clears. Null would not, the API passes over it.
  if ('name' in record) input.name = optString(record, 'name')
  if ('contactNumber' in record) {
    input.contactNumber = optString(record, 'contactNumber')
  }
  const emailVerified = optBoolean(record, 'emailVerified')
  const phoneVerified = optBoolean(record, 'phoneVerified')
  if (emailVerified !== undefined) input.emailVerified = emailVerified
  if (phoneVerified !== undefined) input.phoneVerified = phoneVerified
  if (Object.keys(input).length === 0) {
    throw new ToolInputError('Provide a field to change.')
  }
  const data = await client.graphql<{ adminUpdateUser: unknown }>(AdminUpdateUser, {
    id,
    input,
  })
  if (!data.adminUpdateUser) throw new Error('adminUpdateUser returned no user')
  return { user: data.adminUpdateUser }
}

async function setUserDisabled(client: AdminMcpClient, args: unknown) {
  const record = argsOf(args, ['id', 'disabled', 'confirm'])
  const disabled = requireBoolean(record, 'disabled')
  requireConfirm(record, DISABLE_BECAUSE)
  const id = requireId(record)
  const data = await client.graphql<{ adminSetUserDisabled: unknown }>(
    AdminSetUserDisabled,
    { id, disabled },
  )
  if (!data.adminSetUserDisabled) throw new Error('adminSetUserDisabled returned no user')
  return { user: data.adminSetUserDisabled, message: userDisabledResult(disabled) }
}

async function setWorkerPro(client: AdminMcpClient, args: unknown) {
  const record = argsOf(args, ['userId', 'length', 'date', 'confirm'])
  requireConfirm(record, GIVE_PRO_BECAUSE)
  const userId = requireId(record, 'userId')
  const length = optEnum(record, 'length', LENGTHS)
  if (!length) throw new ToolInputError('length is required.')
  const chosen = unlimitedUntil(length, optString(record, 'date'))
  if ('error' in chosen) throw new ToolInputError(chosen.error)
  const data = await client.graphql<{ adminSetWorkerPro: { id: string } }>(
    AdminSetWorkerPro,
    { userId, until: chosen.until ? chosen.until.toISOString() : null },
  )
  if (!data.adminSetWorkerPro) throw new Error('adminSetWorkerPro returned no user')
  return {
    userId: data.adminSetWorkerPro.id,
    until: chosen.until ? chosen.until.toISOString() : null,
    message: 'Slashie Pro given. Nothing changed in Stripe.',
  }
}

async function endWorkerPro(client: AdminMcpClient, args: unknown) {
  const record = argsOf(args, ['userId', 'confirm'])
  requireConfirm(record, END_PRO_BECAUSE)
  const userId = requireId(record, 'userId')
  const data = await client.graphql<{ adminEndWorkerPro: { id: string } }>(
    AdminEndWorkerPro,
    { userId },
  )
  if (!data.adminEndWorkerPro) throw new Error('adminEndWorkerPro returned no user')
  return {
    userId: data.adminEndWorkerPro.id,
    message: 'Slashie Pro ended. Nothing changed in Stripe.',
  }
}

async function recordRightToWork(client: AdminMcpClient, args: unknown) {
  const record = argsOf(args, [
    'userId',
    'method',
    'passed',
    'endsOn',
    'recheckOn',
    'confirm',
  ])
  requireConfirm(record, RIGHT_TO_WORK_BECAUSE)
  const userId = requireId(record, 'userId')
  const method = optEnum(record, 'method', RIGHT_TO_WORK_METHODS)
  if (!method) throw new ToolInputError('method is required.')
  const passed = requireBoolean(record, 'passed')
  const endsOn = optDay(record, 'endsOn')
  const recheckOn = optDay(record, 'recheckOn')
  if (!passed && (endsOn || recheckOn)) {
    throw new ToolInputError('endsOn and recheckOn only go with passed: true.')
  }
  const dates = passedDates(endsOn, recheckOn)
  if ('error' in dates) throw new ToolInputError(dates.error)
  try {
    await client.graphql(AdminRecordRightToWorkCheck, {
      userId,
      method,
      passed,
      ...dates,
    })
  } catch (error) {
    throw new Error(
      rightToWorkErrorMessage(error instanceof Error ? error.message : ''),
    )
  }
  return {
    userId,
    method,
    passed,
    ...dates,
    message: `${rightToWorkCheckLabel(method)}: recorded as ${passed ? 'passed' : 'failed'}.`,
  }
}

async function updateReportStatus(client: AdminMcpClient, args: unknown) {
  const record = argsOf(args, ['id', 'status'])
  const id = requireId(record)
  const status = optEnum(record, 'status', REPORT_STATUSES)
  if (!status) throw new ToolInputError('status is required.')
  const data = await client.graphql<{ adminUpdateReportStatus: unknown }>(
    AdminUpdateReportStatus,
    { id, status },
  )
  if (!data.adminUpdateReportStatus) {
    throw new Error('adminUpdateReportStatus returned no report')
  }
  return { report: data.adminUpdateReportStatus }
}

async function updateFeedbackStatus(client: AdminMcpClient, args: unknown) {
  const record = argsOf(args, ['id', 'status'])
  const id = requireId(record)
  const status = optEnum(record, 'status', FEEDBACK_STATUSES)
  if (!status) throw new ToolInputError('status is required.')
  const data = await client.graphql<{
    adminUpdateFeedbackStatus: FeedbackApiPayload | null
  }>(AdminUpdateFeedbackStatus, { id, status })
  if (!data.adminUpdateFeedbackStatus) {
    throw new Error('adminUpdateFeedbackStatus returned no feedback')
  }
  return { feedback: feedbackFromApi(data.adminUpdateFeedbackStatus) }
}

async function sendAnnouncement(client: AdminMcpClient, args: unknown) {
  try {
    return await sendAnnouncementInner(client, args)
  } catch (error) {
    if (error instanceof ToolInputError) throw error
    const message = error instanceof Error ? error.message : 'Something went wrong'
    throw new Error(announcementErrorMessage(message))
  }
}

async function sendAnnouncementInner(client: AdminMcpClient, args: unknown) {
  const record = argsOf(args, [
    'title',
    'body',
    'imageUrl',
    'userIds',
    'cohortKeys',
    'dryRun',
    'confirm',
  ])
  const dryRun = optBoolean(record, 'dryRun') ?? true
  if (!dryRun) requireConfirm(record, SEND_BECAUSE)
  const cohortKeys = readCohorts(record.cohortKeys)
  const parsed = parseAnnouncement({
    ...ANNOUNCEMENT_DEFAULTS,
    title: optString(record, 'title'),
    body: optString(record, 'body'),
    imageUrl: optString(record, 'imageUrl'),
    userIdsText: stringList(
      'userIds' in record ? record.userIds : [],
      'userIds',
    ).join('\n'),
    cohortKeys,
  })
  if (!parsed.ok) {
    const message = Object.values(parsed.errors)[0] ?? 'That announcement is not valid.'
    throw new ToolInputError(message)
  }
  const checked = await flash(client, parsed.draft, true)
  if (dryRun) {
    return {
      dryRun: true,
      recipientCount: checked.recipientCount,
      auditId: checked.audit.id,
      sent: false,
      message:
        checked.recipientCount > 0
          ? `Nothing was sent. ${checked.recipientCount} people would receive it. A dry run still writes an audit row. To send, call again with dryRun: false and confirm: true.`
          : 'Nothing was sent. No one matches that audience.',
    }
  }
  if (checked.recipientCount <= 0) {
    throw new ToolInputError('There is no one to send this to. Nothing was sent.')
  }
  const sent = await flash(client, parsed.draft, false).catch((error) => {
    const message = error instanceof Error ? error.message : ''
    // It may have gone out, so never the API's own "Try again.".
    throw isRefusal(message)
      ? error
      : new Error(unsureSendMessage(message, true))
  })
  return {
    dryRun: sent.dryRun,
    recipientCount: sent.recipientCount,
    auditId: sent.audit.id,
    sent: !sent.dryRun,
    message: sent.dryRun
      ? 'The API treated this as a dry run. Nothing was sent.'
      : 'Sent. It goes out straight away with a push and cannot be taken back.',
  }
}

function readCohorts(value: unknown): AnnouncementCohortKey[] {
  if (value === undefined) return []
  const keys = stringList(value, 'cohortKeys')
  const allowed = new Set<string>(COHORT_KEYS)
  for (const key of keys) {
    if (!allowed.has(key)) {
      throw new ToolInputError(
        `Unknown cohort "${key}". The panel's cohorts are ${COHORT_KEYS.join(', ')}.`,
      )
    }
  }
  return keys as AnnouncementCohortKey[]
}

async function flash(
  client: AdminMcpClient,
  draft: Parameters<typeof toAnnouncementInput>[0],
  dryRun: boolean,
) {
  const data = await client.graphql<{
    adminSendSystemFlash: {
      dryRun: boolean
      recipientCount: number
      audit: { id: string }
    } | null
  }>(AdminSendSystemFlash, { input: toAnnouncementInput(draft, dryRun) })
  if (!data.adminSendSystemFlash) {
    throw new Error('adminSendSystemFlash returned nothing')
  }
  return data.adminSendSystemFlash
}
