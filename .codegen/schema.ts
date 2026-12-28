export type Maybe<T> = T | null;
export type InputMaybe<T> = Maybe<T>;
export type Exact<T extends { [key: string]: unknown }> = { [K in keyof T]: T[K] };
export type MakeOptional<T, K extends keyof T> = Omit<T, K> & { [SubKey in K]?: Maybe<T[SubKey]> };
export type MakeMaybe<T, K extends keyof T> = Omit<T, K> & { [SubKey in K]: Maybe<T[SubKey]> };
export type MakeEmpty<T extends { [key: string]: unknown }, K extends keyof T> = { [_ in K]?: never };
export type Incremental<T> = T | { [P in keyof T]?: P extends ' $fragmentName' | '__typename' ? T[P] : never };
/** All built-in and custom scalars, mapped to their actual values */
export type Scalars = {
  ID: { input: string; output: string; }
  String: { input: string; output: string; }
  Boolean: { input: boolean; output: boolean; }
  Int: { input: number; output: number; }
  Float: { input: number; output: number; }
  DateTime: { input: any; output: any; }
  JSON: { input: any; output: any; }
};

export type AcceptQuoteInput = {
  /** Optional location update when accepting. */
  location?: InputMaybe<LocationInput>;
  /** Quote to accept for the task. */
  quoteId: Scalars['ID']['input'];
  /** One of the quote's `proposedSlots`; becomes the order's booked time. Must still be in the future. */
  selectedSlotId: Scalars['ID']['input'];
};

export type AcceptQuotePayload = {
  order: Order;
  task: Task;
};

export type AccountDeletionBlocker = {
  kind: AccountDeletionBlockerKind;
  orderId: Scalars['ID']['output'];
  taskId: Scalars['ID']['output'];
};

export enum AccountDeletionBlockerKind {
  /** An order that is ACTIVE, RESCHEDULING, CANCEL_REQUESTED or CONFLICT. */
  LiveOrder = 'LIVE_ORDER'
}

export type AddQuoteInput = {
  message?: InputMaybe<Scalars['String']['input']>;
  price: PriceInput;
  /** 1-2 exact slots the worker can do the job. */
  proposedSlots: Array<TimeSlotInput>;
  taskId: Scalars['ID']['input'];
};

export type AdditionalEntityFields = {
  path?: InputMaybe<Scalars['String']['input']>;
  type?: InputMaybe<Scalars['String']['input']>;
};

/**
 * Ops allowlist row. `@admin` also requires a verified `@slashie.app` account
 * whose id matches `userId` once the row is linked. Not a marketplace user role.
 */
export type Admin = {
  /** Inactive rows cannot call `@admin` fields. */
  active: Scalars['Boolean']['output'];
  createdAt: Scalars['DateTime']['output'];
  /** Normalized lowercase email. Unique. Must end with `@slashie.app`. */
  email: Scalars['String']['output'];
  id: Scalars['ID']['output'];
  /**
   * Linked user id. Set on the first successful `@admin` call by the verified
   * account with this email. Later calls must be that same user.
   */
  userId?: Maybe<Scalars['ID']['output']>;
};

export type AdminAddLlmKeyInput = {
  defaultModel?: InputMaybe<Scalars['String']['input']>;
  /** Makes it the default in place of the current one. The first key always is. */
  isDefault?: InputMaybe<Scalars['Boolean']['input']>;
  /** The provider's API key. Kept encrypted and never returned. */
  key: Scalars['String']['input'];
  /** 1 to 60 characters. */
  label: Scalars['String']['input'];
  provider: LlmProvider;
};

/**
 * A key an AI assistant uses to call the `@admin` operations through the admin
 * MCP (BE-165). The key itself is shown once, when it is made; only its
 * SHA-256 hash is stored. A key is sent as `Authorization: Bearer <key>` and
 * works until it is revoked, whatever happens to the sign-in of the admin who
 * made it. It stops working while that admin is not an active admin.
 *
 * A request with a key can call `@admin` operations only, and cannot make,
 * list or revoke keys.
 */
export type AdminAiKey = {
  createdAt: Scalars['DateTime']['output'];
  id: Scalars['ID']['output'];
  /** The last 4 characters of the key, to tell keys apart. */
  last4: Scalars['String']['output'];
  /** The last time the key was accepted, to the nearest minute. Null: never used. */
  lastUsedAt?: Maybe<Scalars['DateTime']['output']>;
  /** Email of the admin who made the key. */
  madeBy: Scalars['String']['output'];
  name: Scalars['String']['output'];
  /** Set once and for good. A revoked key is refused like a wrong one. */
  revokedAt?: Maybe<Scalars['DateTime']['output']>;
  /** Email of the admin who revoked the key. */
  revokedBy?: Maybe<Scalars['String']['output']>;
};

/** What someone did, or what was done with a task, in the last 30 days. */
export type AdminAnalytics = {
  configured: Scalars['Boolean']['output'];
  counts: Array<AdminEventCount>;
  error?: Maybe<Scalars['String']['output']>;
  /** The last 40, newest first. */
  events: Array<AdminAnalyticsEvent>;
};

export type AdminAnalyticsEvent = {
  distinctId: Scalars['String']['output'];
  event: Scalars['String']['output'];
  timestamp: Scalars['String']['output'];
};

/**
 * Segments an admin may target. Unioned with explicit `userIds`. There is no
 * all-users value: omitting both targets is rejected.
 */
export enum AdminCohortKey {
  FoundingWorkers = 'founding_workers',
  GeoWatfordBushey = 'geo_watford_bushey'
}

export type AdminCreateAiKeyPayload = {
  aiKey: AdminAiKey;
  /** The whole key. This response is the only place it ever appears. */
  key: Scalars['String']['output'];
};

/** How many records of each kind a delete removes (BE-171). */
export type AdminDeleteCounts = {
  blocks: Scalars['Int']['output'];
  feedbacks: Scalars['Int']['output'];
  messages: Scalars['Int']['output'];
  orders: Scalars['Int']['output'];
  pushTokens: Scalars['Int']['output'];
  quoteInvitations: Scalars['Int']['output'];
  quotes: Scalars['Int']['output'];
  reports: Scalars['Int']['output'];
  reviews: Scalars['Int']['output'];
  savedWorkers: Scalars['Int']['output'];
  tasks: Scalars['Int']['output'];
  threads: Scalars['Int']['output'];
  users: Scalars['Int']['output'];
  workers: Scalars['Int']['output'];
};

/**
 * Accounts and tasks to delete for good (BE-171). At most 50 accounts and 200
 * tasks. Every task an account posted is added to the plan.
 */
export type AdminDeleteInput = {
  taskIds?: InputMaybe<Array<Scalars['ID']['input']>>;
  userIds?: InputMaybe<Array<Scalars['ID']['input']>>;
};

export type AdminDeletePlan = {
  /**
   * Tasks outside the plan where one of the accounts has a quote or a booking.
   * While there are any the delete is refused: add them to `taskIds`, or drop
   * the account.
   */
  blockingTaskIds: Array<Scalars['ID']['output']>;
  counts: AdminDeleteCounts;
  /** The tasks asked for, plus every task those accounts posted. */
  taskIds: Array<Scalars['ID']['output']>;
  /** Stands for this exact plan. `adminDeleteForGood` needs it back. */
  token: Scalars['String']['output'];
  /** The accounts asked for. */
  userIds: Array<Scalars['ID']['output']>;
};

export type AdminDeleteResult = {
  counts: AdminDeleteCounts;
  /**
   * False when a stored file could not be removed (logged). The records are
   * gone either way.
   */
  storedFilesRemoved: Scalars['Boolean']['output'];
  taskIds: Array<Scalars['ID']['output']>;
  userIds: Array<Scalars['ID']['output']>;
};

export type AdminEventCount = {
  count: Scalars['Int']['output'];
  event: Scalars['String']['output'];
  /** How many different people. */
  users: Scalars['Int']['output'];
};

/**
 * Templated ops reply for a feedback row. Not sent automatically — copy and
 * personalise before sending.
 */
export type AdminFeedbackDraftReply = {
  bodyHtml?: Maybe<Scalars['String']['output']>;
  bodyText: Scalars['String']['output'];
  subject: Scalars['String']['output'];
};

/**
 * Point-in-time counts for the product-feedback inbox. Distinct from
 * `adminOpsSummary.openReports` / trust reports.
 */
export type AdminFeedbackSummary = {
  dismissed: Scalars['Int']['output'];
  open: Scalars['Int']['output'];
  replied: Scalars['Int']['output'];
  reviewed: Scalars['Int']['output'];
  total: Scalars['Int']['output'];
};

export type AdminIssue = {
  /** GitHub names. */
  assignees: Array<Scalars['String']['output']>;
  author?: Maybe<Scalars['String']['output']>;
  closedAt?: Maybe<Scalars['DateTime']['output']>;
  column: AdminIssueColumn;
  comments: Scalars['Int']['output'];
  createdAt: Scalars['DateTime']['output'];
  /** `repo#number`. */
  id: Scalars['ID']['output'];
  /** Closed as not planned: in `DONE`, but nobody did it. */
  isNotPlanned: Scalars['Boolean']['output'];
  /** Without the `status:` labels, which are the column. */
  labels: Array<AdminIssueLabel>;
  number: Scalars['Int']['output'];
  repo: Scalars['String']['output'];
  title: Scalars['String']['output'];
  updatedAt: Scalars['DateTime']['output'];
  url: Scalars['String']['output'];
};

export type AdminIssueBoard = {
  /** At most a minute old. */
  fetchedAt: Scalars['DateTime']['output'];
  /** True when a repository has more issues than are read (500). */
  isCut: Scalars['Boolean']['output'];
  /**
   * Every open issue of every repository, and those closed in the last 30 days.
   * Last changed first. Pull requests are left out.
   */
  issues: Array<AdminIssue>;
  /** Every repository that was read, by name. */
  repos: Array<Scalars['String']['output']>;
};

/**
 * Where an issue stands, by its label: `status: in progress`, `status: blocked`
 * or `status: in review`. An open issue without one is `TODO`, a closed one is
 * `DONE`.
 */
export enum AdminIssueColumn {
  Blocked = 'BLOCKED',
  Done = 'DONE',
  InProgress = 'IN_PROGRESS',
  InReview = 'IN_REVIEW',
  Todo = 'TODO'
}

export type AdminIssueLabel = {
  /** Six hex digits, no `#`. */
  color: Scalars['String']['output'];
  name: Scalars['String']['output'];
};

/**
 * An AI provider's API key for the agent in the admin panel (BE-174): Slashie's
 * own account at Anthropic, OpenAI and so on. Not an `AdminAiKey`, which lets
 * an outside assistant call this API.
 *
 * Stored encrypted (AES-256-GCM). The key itself is on no type and in no list.
 * Every admin sees and uses the same keys. While there is any key, exactly one
 * has `isDefault`.
 */
export type AdminLlmKey = {
  /** Email of the admin who added the key. */
  addedBy: Scalars['String']['output'];
  createdAt: Scalars['DateTime']['output'];
  /**
   * The model a new chat starts with, by the provider's own name for it. An
   * Anthropic key without one says Claude Sonnet. Null: none chosen.
   */
  defaultModel?: Maybe<Scalars['String']['output']>;
  id: Scalars['ID']['output'];
  /** The key a new chat starts with. */
  isDefault: Scalars['Boolean']['output'];
  label: Scalars['String']['output'];
  /** The last 4 characters of the key, to tell keys apart. */
  last4: Scalars['String']['output'];
  /** The last time the agent used the key, to the nearest minute. Null: never. */
  lastUsedAt?: Maybe<Scalars['DateTime']['output']>;
  provider: LlmProvider;
  /** When the key was last swapped for a new one (`adminReplaceLlmKey`). */
  replacedAt?: Maybe<Scalars['DateTime']['output']>;
};

/**
 * A ranged Mongo count plus the immediately preceding window of the same length.
 * `percentChange` is `((current - previous) / previous) * 100`. Null when previous
 * is 0 and current is not (undefined % from zero). 0 when both are 0.
 */
export type AdminOpsMetric = {
  current: Scalars['Int']['output'];
  percentChange?: Maybe<Scalars['Float']['output']>;
  previous: Scalars['Int']['output'];
};

/**
 * Preset windows for `adminOpsSummary`. All windows are UTC and half-open
 * `[from, to)`. Rolling ranges are `[now - N days, now)`. `THIS_MONTH` is
 * `[UTC month start, now)` compared with the same elapsed slice of the previous
 * month. `LAST_MONTH` is the previous UTC calendar month vs the month before.
 * Pass `dateFrom` and `dateTo` together to override with a custom window.
 */
export enum AdminOpsRange {
  Last_7Days = 'LAST_7_DAYS',
  Last_30Days = 'LAST_30_DAYS',
  LastMonth = 'LAST_MONTH',
  ThisMonth = 'THIS_MONTH'
}

/**
 * Mongo-authoritative ops KPIs for the admin dashboard. Ranged fields use the
 * resolved `[dateFrom, dateTo)` window; snapshot fields are current as of now.
 */
export type AdminOpsSummary = {
  dateFrom: Scalars['DateTime']['output'];
  dateTo: Scalars['DateTime']['output'];
  /**
   * Point-in-time: users with `disabled: true`. Missing field is treated as not
   * disabled.
   */
  disabledUsers: Scalars['Int']['output'];
  /**
   * Point-in-time: tasks suspended by Slashie (`Task.suspension.bySlashie`).
   * Tasks suspended only because the poster's account is suspended are not
   * counted.
   */
  hiddenTasks: Scalars['Int']['output'];
  /** Orders that reached COMPLETED (mutual Done or 7-day auto-Done) in the window, by `closedAt`. */
  jobsCompleted: AdminOpsMetric;
  /** Users with `createdAt` in the window. */
  newUsers: AdminOpsMetric;
  /** Point-in-time: reports currently `OPEN`. */
  openReports: Scalars['Int']['output'];
  /** Orders with `createdAt` in the window (one per accepted quote). */
  ordersOpened: AdminOpsMetric;
  previousDateFrom: Scalars['DateTime']['output'];
  previousDateTo: Scalars['DateTime']['output'];
  /**
   * Quotes currently `ACCEPTED` whose `createdAt` falls in the window. Quotes have
   * no status-changed timestamp, so this is dated by send time, not accept time.
   */
  quotesAccepted: AdminOpsMetric;
  /**
   * Always 0: quotes can no longer be declined (BE-113). Kept until the admin
   * panel stops reading it.
   * @deprecated Quotes can no longer be declined (BE-113). Always 0.
   */
  quotesDeclined: AdminOpsMetric;
  /** Quotes with `createdAt` in the window (any later status, including withdrawn). */
  quotesSent: AdminOpsMetric;
  range: AdminOpsRange;
  /** Trust reports with `createdAt` in the window (any status). */
  reportsSubmitted: AdminOpsMetric;
  /**
   * Point-in-time: workers waiting for an admin to check their right to work, by
   * share code (BE-164) or by a manual passport check (BE-174). The same workers
   * `adminUsers(rightToWorkWaiting: true)` lists.
   */
  rightToWorkWaiting: Scalars['Int']['output'];
  /** Point-in-time: every `TaskStatus` and its current document count. */
  tasksByStatus: Array<AdminTaskStatusCount>;
  /** Tasks with `createdAt` in the window (all statuses, including suspended/drafts). */
  tasksCreated: AdminOpsMetric;
  /**
   * Workers whose setup was submitted in the window (`setupCompletedAt`, the same
   * flag as public `Query.workers` visibility). Incomplete setup drafts are excluded.
   */
  workersRegistered: AdminOpsMetric;
};

/**
 * Slashie Pro (unlimited quotes) given by Slashie in admin (BE-117). While it
 * lasts and the worker has no live Stripe plan, `membership` reads as a paid Slashie Pro plan
 * with no auto-renew that ends at `until` (no end when null). Stripe is never
 * told, and a worker who pays keeps paying. There's no Stripe plan to manage
 * (`canManageBilling` false); with an end date the worker can start a paid
 * plan whose first charge is on that date (`canUpgrade`, BE-119).
 */
export type AdminPro = {
  grantedAt: Scalars['DateTime']['output'];
  /** The admin who gave it: their name, else their email. */
  grantedBy?: Maybe<Scalars['String']['output']>;
  /** When it ends; null for no end. */
  until?: Maybe<Scalars['DateTime']['output']>;
};

export type AdminProgress = {
  /** When it was read from GitHub. At most a minute old. */
  fetchedAt: Scalars['DateTime']['output'];
  /** Blocked first, then at risk, then by priority. */
  reports: Array<AdminProgressReport>;
};

export type AdminProgressItem = {
  /** Null for a line without a checkbox. */
  done?: Maybe<Scalars['Boolean']['output']>;
  /** Markdown on one line. Can hold `[[wikilinks]]`. */
  text: Scalars['String']['output'];
};

export enum AdminProgressPriority {
  High = 'HIGH',
  Low = 'LOW',
  Medium = 'MEDIUM'
}

/**
 * One page of `06-Progress/` in the wiki. What the page leaves out is null or
 * empty, never guessed.
 */
export type AdminProgressReport = {
  blocked: Array<AdminProgressItem>;
  /** Ticked boxes on the whole page, of `boxesTotal`. */
  boxesDone: Scalars['Int']['output'];
  boxesTotal: Scalars['Int']['output'];
  domain?: Maybe<Scalars['String']['output']>;
  doneLately: Array<AdminProgressItem>;
  /**
   * Not updated for 14 days or more, or no date on the page. False once the
   * status is `DONE`.
   */
  isOld: Scalars['Boolean']['output'];
  /** `YYYY-MM-DD`, as written on the page. */
  lastUpdated?: Maybe<Scalars['String']['output']>;
  next: Array<AdminProgressItem>;
  now: Array<AdminProgressItem>;
  owner?: Maybe<Scalars['String']['output']>;
  /** Path in the wiki, for `adminWikiFile`. */
  path: Scalars['String']['output'];
  priority?: Maybe<AdminProgressPriority>;
  status?: Maybe<AdminProgressStatus>;
  summary?: Maybe<Scalars['String']['output']>;
  tags: Array<Scalars['String']['output']>;
  title: Scalars['String']['output'];
  /** The page on GitHub. */
  url: Scalars['String']['output'];
};

export enum AdminProgressStatus {
  AtRisk = 'AT_RISK',
  Blocked = 'BLOCKED',
  Done = 'DONE',
  OnTrack = 'ON_TRACK',
  Paused = 'PAUSED'
}

/** One review as ops see it, hidden or not (BE-184). */
export type AdminReview = {
  abuseFlags: Array<ReviewAbuseFlag>;
  /** Null while the review is not hidden. */
  hiddenBy?: Maybe<ReviewHiddenBy>;
  review: Review;
};

export type AdminReviewSignal = {
  abuseFlags: Array<ReviewAbuseFlag>;
  review: Review;
};

export type AdminReviewSignalPage = {
  items: Array<AdminReviewSignal>;
  /** Opaque cursor (review id) for the next page, or null when there are no more items. */
  nextCursor?: Maybe<Scalars['String']['output']>;
};

export type AdminSendSystemFlashInput = {
  body: Scalars['String']['input'];
  cohortKeys?: InputMaybe<Array<AdminCohortKey>>;
  /**
   * When true, resolve the recipient count and write an audit row, but do not
   * write flashes.
   */
  dryRun: Scalars['Boolean']['input'];
  /** Optional https image shown on the flash card. */
  imageUrl?: InputMaybe<Scalars['String']['input']>;
  title: Scalars['String']['input'];
  /** Explicit recipients. Unioned with `cohortKeys`. Both empty is rejected. */
  userIds?: InputMaybe<Array<Scalars['ID']['input']>>;
};

export type AdminSendSystemFlashPayload = {
  audit: AdminSystemFlashAudit;
  dryRun: Scalars['Boolean']['output'];
  recipientCount: Scalars['Int']['output'];
};

/** Audit row for an ops announcement sent to `SYSTEM` threads. */
export type AdminSystemFlashAudit = {
  /**
   * The admin's email. For an announcement sent with an AI key (BE-165):
   * `AI key <name>, made by <email>`, and `actorUserId` is the admin who made
   * the key.
   */
  actorEmail: Scalars['String']['output'];
  actorUserId: Scalars['ID']['output'];
  body: Scalars['String']['output'];
  cohortKeys: Array<Scalars['String']['output']>;
  createdAt: Scalars['DateTime']['output'];
  dryRun: Scalars['Boolean']['output'];
  id: Scalars['ID']['output'];
  imageUrl?: Maybe<Scalars['String']['output']>;
  /** The flashes written. Empty for dry runs. */
  itemIds: Array<Scalars['ID']['output']>;
  recipientCount: Scalars['Int']['output'];
  /** Resolved recipients after union and de-duplication. */
  recipientUserIds: Array<Scalars['ID']['output']>;
  title: Scalars['String']['output'];
  /** Explicit user ids requested (before cohort union). */
  userIds: Array<Scalars['ID']['output']>;
};

export type AdminTaskActivity = {
  /**
   * Set when the change was made with an AI key: `AI key <name>, made by
   * <email>`. `actorUserId` is then the admin who made the key. Null otherwise.
   */
  actorLabel?: Maybe<Scalars['String']['output']>;
  actorUserId?: Maybe<Scalars['ID']['output']>;
  body?: Maybe<Scalars['String']['output']>;
  createdAt: Scalars['DateTime']['output'];
  orderId?: Maybe<Scalars['ID']['output']>;
  quoteId?: Maybe<Scalars['ID']['output']>;
  source: AdminTaskActivitySource;
  title?: Maybe<Scalars['String']['output']>;
  type: Scalars['String']['output'];
  /** Flashes: who can see it. Empty for timeline rows. */
  visibleToUserIds: Array<Scalars['ID']['output']>;
};

/**
 * Unified activity row for a task dossier, newest first, one row per event: the
 * flash when the event raised one (with who could see it), otherwise the task
 * timeline event (task edits, reviews, withdrawn or lapsed booking requests).
 * Flashes that are not events, such as review prompts, are rows too. Chat
 * messages are not included. The full typed log is `task.timeline`.
 */
export enum AdminTaskActivitySource {
  Flash = 'FLASH',
  Timeline = 'TIMELINE'
}

/**
 * Everything related to one task for ops. Prefer this over stitching public queries.
 * Task is owner-shaped so location/address and both suspension reasons
 * (`task.suspension`) are visible. Quotes always come with the quoting worker
 * (`Quote.workerUserId`, and `Quote.worker` including the email). Suspensions
 * and their lifting are `TIMELINE` activity rows (`TASK_SUSPENDED`,
 * `TASK_UNSUSPENDED`) whose `body` holds the reason and whose `actorUserId` is
 * the admin who did it.
 */
export type AdminTaskDossier = {
  activity: Array<AdminTaskActivity>;
  orders: Array<Order>;
  poster?: Maybe<User>;
  quotes: Array<Quote>;
  task: Task;
  /**
   * Union of workers linked via quotes or orders on this task. Users without a
   * worker profile are omitted here (they still appear on quotes/orders).
   */
  workers: Array<Worker>;
};

/** Ops search across all tasks (including suspended, cancelled, and non-OPEN). */
export type AdminTaskFilter = {
  /**
   * Map viewport: tasks whose `location` falls inside the box (inclusive).
   * South-west / north-east corners. Antimeridian-crossing boxes are rejected
   * (`INVALID_BOUNDS`). Combine with `after` / `nextCursor` to page pins in view.
   */
  bbox?: InputMaybe<GeoBoundsInput>;
  /** Inclusive upper bound on `budget.amount`. */
  budgetMax?: InputMaybe<Scalars['Float']['input']>;
  /** Inclusive lower bound on `budget.amount`. */
  budgetMin?: InputMaybe<Scalars['Float']['input']>;
  /** Exact budget type (`ONE_OFF`, `PER_DAY`, `PER_HOUR`). */
  budgetType?: InputMaybe<TaskBudgetType>;
  /**
   * Tasks that have this category: case-insensitive exact match on any of
   * `categories` (same rule as public `TaskFilter.category`).
   */
  category?: InputMaybe<Scalars['String']['input']>;
  /** Inclusive lower bound on task `createdAt` (`createdAt >= value`). */
  createdAfter?: InputMaybe<Scalars['DateTime']['input']>;
  /** Inclusive upper bound on task `createdAt` (`createdAt <= value`). */
  createdBefore?: InputMaybe<Scalars['DateTime']['input']>;
  /**
   * When set, only tasks suspended by Slashie, or only tasks that are not.
   * @deprecated Use `suspended`.
   */
  hidden?: InputMaybe<Scalars['Boolean']['input']>;
  /** Exact task id lookup. */
  id?: InputMaybe<Scalars['ID']['input']>;
  /** Exact poster user id (`Task.createdByUserId`). */
  posterId?: InputMaybe<Scalars['ID']['input']>;
  /**
   * Case-insensitive match on poster email or profile name. A 24-char hex value
   * also matches the poster user id.
   */
  posterSearch?: InputMaybe<Scalars['String']['input']>;
  /**
   * Case-insensitive match on title, description, or place name. A 24-char hex
   * value also matches the task id.
   */
  search?: InputMaybe<Scalars['String']['input']>;
  /** Constrain by status(es). Omit for all statuses. */
  status?: InputMaybe<Array<TaskStatus>>;
  /**
   * When set, only suspended tasks (for any reason, see `Task.suspension`), or
   * only tasks that are not suspended.
   */
  suspended?: InputMaybe<Scalars['Boolean']['input']>;
};

/**
 * Point-in-time task count for one `TaskStatus`. `adminOpsSummary.tasksByStatus`
 * always includes every status, including zeros.
 */
export type AdminTaskStatusCount = {
  count: Scalars['Int']['output'];
  status: TaskStatus;
};

/** The same as `AdminPro`, under its old name (BE-136). Read `Worker.adminPro`. */
export type AdminUnlimited = {
  grantedAt: Scalars['DateTime']['output'];
  grantedBy?: Maybe<Scalars['String']['output']>;
  until?: Maybe<Scalars['DateTime']['output']>;
};

/** A field left out stays as it is. */
export type AdminUpdateLlmKeyInput = {
  /** Null or empty clears it. */
  defaultModel?: InputMaybe<Scalars['String']['input']>;
  /** True makes it the default. False does nothing: choose another key instead. */
  isDefault?: InputMaybe<Scalars['Boolean']['input']>;
  label?: InputMaybe<Scalars['String']['input']>;
};

/**
 * God-mode task amendments. Every field is optional; only provided fields change.
 * Ignores poster ownership and OPEN/DRAFT restrictions. Input is still validated.
 */
export type AdminUpdateTaskInput = {
  budget?: InputMaybe<TaskBudgetInput>;
  /** Replaces all categories. Same rules as `CreateTaskInput.categories`. */
  categories?: InputMaybe<Array<Scalars['String']['input']>>;
  /** Date and time preference. Pass null to clear. */
  datetime?: InputMaybe<TaskDateTimeInput>;
  description?: InputMaybe<Scalars['String']['input']>;
  /**
   * True suspends the task by Slashie, false lifts that; the same as
   * `adminSetTaskSuspended` (it logs `TASK_SUSPENDED` / `TASK_UNSUSPENDED`, not
   * a `TASK_UPDATED` line). A value that matches the task changes nothing.
   * @deprecated Use `adminSetTaskSuspended`.
   */
  hidden?: InputMaybe<Scalars['Boolean']['input']>;
  location?: InputMaybe<TaskLocationInput>;
  /**
   * Every payment method the task accepts (BE-170), as on the poster's own edit
   * (BE-148): stored in the order Cash, Bank transfer, Pay by card. Null or left
   * out changes nothing; an empty list is refused (`PAYMENT_METHOD_REQUIRED`).
   * It wins over the older `budget.paymentMethod`, which never changes this list.
   */
  paymentMethods?: InputMaybe<Array<TaskPaymentMethod>>;
  preferredContactMethod?: InputMaybe<TaskContactMethod>;
  status?: InputMaybe<TaskStatus>;
  title?: InputMaybe<Scalars['String']['input']>;
};

/**
 * God-mode user amendments. Every field is optional; only provided fields change.
 * Does not expose or accept password hashes or reset tokens.
 */
export type AdminUpdateUserInput = {
  contactNumber?: InputMaybe<Scalars['String']['input']>;
  emailVerified?: InputMaybe<Scalars['Boolean']['input']>;
  /** Display name (`User.profile.name`). */
  name?: InputMaybe<Scalars['String']['input']>;
  phoneVerified?: InputMaybe<Scalars['Boolean']['input']>;
};

export type AdminVisitDay = {
  /** The day it is compared with. Null where the month before was shorter. */
  before?: Maybe<AdminVisitors>;
  day: Scalars['String']['output'];
  users: Scalars['Int']['output'];
};

export type AdminVisitors = {
  /** `YYYY-MM-DD`, a day in London. */
  day: Scalars['String']['output'];
  users: Scalars['Int']['output'];
};

export type AdminWebsiteStats = {
  /** False when this server has no PostHog key. Then everything else is empty. */
  configured: Scalars['Boolean']['output'];
  /** Why PostHog did not answer, when it did not. */
  error?: Maybe<Scalars['String']['output']>;
  totals: Array<AdminEventCount>;
  /** Every day of the period, oldest first. */
  visitors: Array<AdminVisitDay>;
};

export type AdminWeeklyAnalysis = {
  analysis?: Maybe<AdminWeeklyAnalysisResult>;
  /**
   * Why the last try failed: `ANTHROPIC_NOT_CONFIGURED`,
   * `GITHUB_NOT_CONFIGURED`, `GITHUB_ACCESS_REFUSED`, `GITHUB_UNAVAILABLE`,
   * `ANALYSIS_NOTHING_TO_READ` or `ANALYSIS_FAILED`.
   */
  error?: Maybe<Scalars['String']['output']>;
  /** More than 7 days old, or none yet. */
  isDue: Scalars['Boolean']['output'];
  state: AdminWeeklyAnalysisState;
};

/** Written by AI from the progress pages. Advice to check, not a decision. */
export type AdminWeeklyAnalysisResult = {
  generatedAt: Scalars['DateTime']['output'];
  /** The model that wrote it. */
  model: Scalars['String']['output'];
  /** Most important first, at most 5. */
  priorities: Array<AdminWeeklyPriority>;
  /** At most 5. */
  risks: Array<AdminWeeklyRisk>;
  summary: Scalars['String']['output'];
};

export enum AdminWeeklyAnalysisState {
  /**
   * The last try failed, see `error`. `analysis` is the one before, if there is
   * one.
   */
  Failed = 'FAILED',
  /** None has been written yet. */
  None = 'NONE',
  Ready = 'READY',
  /** One is being written now. `analysis` is the one before, if there is one. */
  Writing = 'WRITING'
}

export type AdminWeeklyPriority = {
  /** The `domain` of the progress page it is about, when it is about one. */
  domain?: Maybe<Scalars['String']['output']>;
  nextStep: Scalars['String']['output'];
  title: Scalars['String']['output'];
  why: Scalars['String']['output'];
};

export type AdminWeeklyRisk = {
  domain?: Maybe<Scalars['String']['output']>;
  title: Scalars['String']['output'];
  why: Scalars['String']['output'];
};

export type AdminWikiEntry = {
  path: Scalars['String']['output'];
  /** In bytes. */
  size: Scalars['Int']['output'];
};

export type AdminWikiFile = {
  /** Obsidian Markdown, without the YAML block. */
  body: Scalars['String']['output'];
  path: Scalars['String']['output'];
  properties: Array<AdminWikiProperty>;
  repo: AdminWikiRepo;
  title: Scalars['String']['output'];
  url: Scalars['String']['output'];
};

export type AdminWikiMatch = {
  /** Up to 3 lines that hold the words. */
  excerpts: Array<Scalars['String']['output']>;
  path: Scalars['String']['output'];
  title: Scalars['String']['output'];
};

/** One line of a page's YAML block. */
export type AdminWikiProperty = {
  name: Scalars['String']['output'];
  values: Array<Scalars['String']['output']>;
};

/** A repository of notes that the API may read. */
export enum AdminWikiRepo {
  Marketing = 'MARKETING',
  Wiki = 'WIKI'
}

export type AdminWikiTree = {
  fetchedAt: Scalars['DateTime']['output'];
  /** Every Markdown file, by path. */
  files: Array<AdminWikiEntry>;
  repo: AdminWikiRepo;
  /** The repository on GitHub. */
  url: Scalars['String']['output'];
};

export type AskAiAboutTaskInput = {
  categories?: InputMaybe<Array<Scalars['String']['input']>>;
  description?: InputMaybe<Scalars['String']['input']>;
  /** The last turns, oldest first. Only the newest 8 are read. */
  history?: InputMaybe<Array<AskAiTurn>>;
  language?: UserLanguage;
  /** At most 1,000 characters. */
  question: Scalars['String']['input'];
  /** What is in the form now. */
  title?: InputMaybe<Scalars['String']['input']>;
};

export type AskAiAboutThreadInput = {
  /** The last turns, oldest first. Only the newest 8 are read. */
  history?: InputMaybe<Array<AskAiTurn>>;
  language?: UserLanguage;
  /** At most 1,000 characters. */
  question: Scalars['String']['input'];
  threadId: Scalars['ID']['input'];
};

export enum AskAiRole {
  Ai = 'AI',
  You = 'YOU'
}

export type AskAiTaskReply = {
  /** A description to put in the form, when it wrote one. */
  description?: Maybe<Scalars['String']['output']>;
  /** Up to 3 things to ask next, in the person's own words. */
  suggestions: Array<Scalars['String']['output']>;
  text: Scalars['String']['output'];
  /** A title to put in the form, when it wrote one. */
  title?: Maybe<Scalars['String']['output']>;
};

export type AskAiThreadReply = {
  /** A message to put in the message box, when it wrote one. Never sent by itself. */
  message?: Maybe<Scalars['String']['output']>;
  /** Up to 3 things to ask next, in the person's own words. */
  suggestions: Array<Scalars['String']['output']>;
  text: Scalars['String']['output'];
};

/** One turn of the conversation so far. The client keeps it; the API does not. */
export type AskAiTurn = {
  role: AskAiRole;
  text: Scalars['String']['input'];
};

export type AskWorkerToQuotePayload = {
  createdAt: Scalars['DateTime']['output'];
  taskId: Scalars['ID']['output'];
  workerUserId: Scalars['ID']['output'];
};

/** One of the viewer's own OPEN tasks, as a candidate for asking a worker to quote. */
export type AskableTask = {
  /** This worker was already asked about this task (also after "Not for me"). */
  alreadyAsked: Scalars['Boolean']['output'];
  /**
   * False when already asked, when the worker has a live quote on the task, or
   * when the task has reached the viewer's limit (`Task.quoteInvitationLimit`).
   */
  canAsk: Scalars['Boolean']['output'];
  task: Task;
};

export type AuthPayload = {
  token: Scalars['String']['output'];
  user: User;
};

export type CheckoutSessionPayload = {
  url: Scalars['String']['output'];
};

export type CreateFeedbackInput = {
  category: FeedbackCategory;
  /** Required for guests. Optional when signed in (defaults to the account email). */
  email?: InputMaybe<Scalars['String']['input']>;
  /** Required free-text. Trimmed and capped at 2000 characters. */
  message: Scalars['String']['input'];
  name?: InputMaybe<Scalars['String']['input']>;
  pageUrl?: InputMaybe<Scalars['String']['input']>;
  path?: InputMaybe<Scalars['String']['input']>;
  /** 1–5. Required when `category` is RATING; optional otherwise. */
  rating?: InputMaybe<Scalars['Int']['input']>;
  userAgent?: InputMaybe<Scalars['String']['input']>;
};

export type CreateReportInput = {
  /** Optional free-text context. Trimmed and capped at 2000 characters. */
  details?: InputMaybe<Scalars['String']['input']>;
  reason: ReportReason;
  targetId: Scalars['ID']['input'];
  targetType: ReportTargetType;
};

export type CreateReviewInput = {
  /** Optional. Trimmed, empty becomes null, capped at 1000 characters. */
  comment?: InputMaybe<Scalars['String']['input']>;
  orderId: Scalars['ID']['input'];
  /** Integer 1–5. */
  stars: Scalars['Int']['input'];
};

export type CreateTaskInput = {
  /**
   * The price. Null or left out: an open budget, where workers quote their own
   * price (BE-139).
   */
  budget?: InputMaybe<TaskBudgetInput>;
  /**
   * 1 to 10 open category tags, any text (for example "Plumbing", "Leaky tap").
   * Each is trimmed with inner spaces collapsed; empty ones are dropped and
   * duplicates removed ignoring case (the first spelling is kept). Errors:
   * `CATEGORY_REQUIRED` (none left), `TOO_MANY_CATEGORIES` (over 10),
   * `CATEGORY_TOO_LONG` (over 64 characters).
   */
  categories: Array<Scalars['String']['input']>;
  /** Date and time preference (before/flexible/exact). */
  datetime?: InputMaybe<TaskDateTimeInput>;
  /**
   * Detailed description of the job. Optional: send an empty string for none
   * (BE-153). Cleaned on save: see `Task.description`.
   */
  description: Scalars['String']['input'];
  /** Additional image URLs or keys after upload. */
  images?: InputMaybe<Array<Scalars['String']['input']>>;
  /**
   * Mark the task urgent (BE-149). True needs Slashie Pro on the poster's
   * account (`PRO_REQUIRED`); false or left out is not urgent.
   */
  isUrgent?: InputMaybe<Scalars['Boolean']['input']>;
  /** Map-derived coordinates and address. `name` is reduced to the town on save. */
  location: TaskLocationInput;
  /**
   * One method, from apps released before `paymentMethods`. Ignored when
   * `paymentMethods` is sent. Older still: `budget.paymentMethod`.
   */
  paymentMethod?: InputMaybe<TaskPaymentMethod>;
  /**
   * Every payment method the poster accepts (BE-148): at least one of Cash,
   * Bank transfer and Pay by card. Repeats are dropped. Required here or, from
   * older apps, as the single `paymentMethod` (`PAYMENT_METHOD_REQUIRED`).
   */
  paymentMethods?: InputMaybe<Array<TaskPaymentMethod>>;
  /** Which profile contact channel may be shared with workers. */
  preferredContactMethod: TaskContactMethod;
  /** Short title for the task. */
  title: Scalars['String']['input'];
};

export enum Currency {
  Gbp = 'GBP',
  Usd = 'USD'
}

/**
 * Customer-side My Tasks achievements. Completed counts, category mix, location,
 * and agreed totals use orders where this account is the customer (host) and
 * status is `COMPLETED`. Canceled and any non-completed status are excluded.
 */
export type CustomerTaskAchievements = {
  /**
   * Accepted quote amounts on `COMPLETED` hosted orders, grouped by currency.
   * Off-platform amounts agreed with the worker. Subscription charges are not included.
   */
  agreedTotalsOnCompletedJobs: Array<Price>;
  /** Category mix of those `COMPLETED` hosted orders (snapshot category). */
  categoryMix: Array<TaskAchievementCategoryShare>;
  /**
   * True when this account has posted any task or has any order as the customer.
   * False when there is no customer-side history.
   */
  hasActivity: Scalars['Boolean']['output'];
  /** Orders with status `COMPLETED` where this account is the customer. */
  hostedCompletedCount: Scalars['Int']['output'];
  /** Most common area on those `COMPLETED` hosted orders. Null when none have a place label. */
  mostUsedLocation?: Maybe<TaskAchievementLocationStat>;
  /**
   * Quotes received on this account's posted tasks. EXPIRED rows (withdrawn or
   * overwritten) and quotes on canceled tasks are excluded.
   */
  quotesReceived: Scalars['Int']['output'];
};

/** Per-device push registration. Multi-device per user is allowed. */
export type DevicePushToken = {
  createdAt: Scalars['DateTime']['output'];
  id: Scalars['ID']['output'];
  platform: PushPlatform;
  token: Scalars['String']['output'];
  updatedAt: Scalars['DateTime']['output'];
};

export type DismissQuoteInvitationPayload = {
  /** When the invitation was dismissed. On a repeat call, the first time. */
  dismissedAt: Scalars['DateTime']['output'];
  taskId: Scalars['ID']['output'];
};

/**
 * Product feedback from a guest or signed-in user (bugs, ratings, feature
 * requests, general comments). Distinct from trust-and-safety `Report`.
 * Submitters see the create payload. Ops list via `@admin` `adminFeedbacks`.
 * There is no public list.
 */
export type Feedback = {
  /** When the auto-ack email was sent. Null if persist succeeded but email failed. */
  ackEmailSentAt?: Maybe<Scalars['DateTime']['output']>;
  category: FeedbackCategory;
  createdAt: Scalars['DateTime']['output'];
  /** Address used for the auto-ack email. From the form, or the signed-in user. */
  email: Scalars['String']['output'];
  id: Scalars['ID']['output'];
  message: Scalars['String']['output'];
  name?: Maybe<Scalars['String']['output']>;
  /** Full page URL they submitted from, when the client sends it. */
  pageUrl?: Maybe<Scalars['String']['output']>;
  /** Path-only fallback (for example `/dashboard`) when a full URL is unavailable. */
  path?: Maybe<Scalars['String']['output']>;
  /** Optional 1–5 score. Required when `category` is RATING. */
  rating?: Maybe<Scalars['Int']['output']>;
  status: FeedbackStatus;
  updatedAt: Scalars['DateTime']['output'];
  /**
   * Live User when `userId` still exists. Admin-shaped for ops. Null for guests
   * or if the account was deleted.
   */
  user?: Maybe<User>;
  userAgent?: Maybe<Scalars['String']['output']>;
  /** Authenticated submitter when the request had a JWT. Null for guests. */
  userId?: Maybe<Scalars['ID']['output']>;
};

export enum FeedbackCategory {
  Bug = 'BUG',
  FeatureRequest = 'FEATURE_REQUEST',
  General = 'GENERAL',
  Rating = 'RATING'
}

export type FeedbackPage = {
  items: Array<Feedback>;
  /** Opaque cursor (`feedback` id) for the next page, or null when there are no more items. */
  nextCursor?: Maybe<Scalars['String']['output']>;
};

export enum FeedbackStatus {
  Dismissed = 'DISMISSED',
  Open = 'OPEN',
  Replied = 'REPLIED',
  Reviewed = 'REVIEWED'
}

/**
 * What a flash is about. When the owner books another worker or that booking
 * completes, the other quoting workers get no flash: their quote stays PENDING
 * and they read `Task.bookingStatus`.
 */
export enum FlashKind {
  CancellationDeclined = 'CANCELLATION_DECLINED',
  CancellationRequested = 'CANCELLATION_REQUESTED',
  /** The customer disputed the invoice. */
  InvoiceDisputed = 'INVOICE_DISPUTED',
  /** The invoice was marked paid: the job is completed. */
  InvoicePaid = 'INVOICE_PAID',
  /**
   * For the worker only, after the booked end, a day later and a week later
   * while no invoice is paid: send your invoice, or mark it paid.
   */
  InvoiceReminder = 'INVOICE_REMINDER',
  /**
   * The worker sent an invoice, or replaced it (BE-155). Carries `orderId`; read
   * the live invoice from the order.
   */
  InvoiceSent = 'INVOICE_SENT',
  OrderCancelled = 'ORDER_CANCELLED',
  OrderCompleted = 'ORDER_COMPLETED',
  OrderConflict = 'ORDER_CONFLICT',
  OrderMarkedDone = 'ORDER_MARKED_DONE',
  OrderMarkedFailed = 'ORDER_MARKED_FAILED',
  QuoteAccepted = 'QUOTE_ACCEPTED',
  /**
   * The owner asked a worker to quote (`askWorkerToQuote`). One flash, visible to
   * the owner and that worker only; push goes to the worker. Its `title` and
   * `body` are worded for the viewer ("{customer} asked you to quote on this
   * task." for the worker, "You asked {worker} to quote." for the owner), in
   * their language. Carries no quote. The worker joins the task thread with it,
   * before any quote.
   */
  QuoteInvited = 'QUOTE_INVITED',
  QuoteReceived = 'QUOTE_RECEIVED',
  /**
   * The worker withdrew their quote. Owner and worker see it; it carries the
   * quote (now WITHDRAWN).
   */
  QuoteWithdrawn = 'QUOTE_WITHDRAWN',
  RescheduleConfirmed = 'RESCHEDULE_CONFIRMED',
  RescheduleDeclined = 'RESCHEDULE_DECLINED',
  RescheduleRequested = 'RESCHEDULE_REQUESTED',
  /** Ask the viewer to review the other party. Carries `orderId`. */
  ReviewPrompt = 'REVIEW_PROMPT',
  /** Ops announcement in the `SYSTEM` thread. */
  SystemAnnouncement = 'SYSTEM_ANNOUNCEMENT',
  /**
   * The owner cancelled the task. Each worker with a pending quote gets one,
   * carrying their quote (still PENDING, so a reopen can bring it back).
   */
  TaskCancelled = 'TASK_CANCELLED',
  /**
   * The owner reopened the task (`reopenTask`). Each worker whose quote is
   * pending again gets one, carrying their quote.
   */
  TaskReopened = 'TASK_REOPENED',
  /**
   * The worker said they are on the way (BE-180). Carries `orderId`; push goes to
   * the customer. Its `title` and `body` are worded for the viewer ("{worker} is
   * on the way", "Due about 13:40." for the customer), in their language, with
   * the time in UK time. `Order.onTheWay` says whether it still holds.
   */
  WorkerOnTheWay = 'WORKER_ON_THE_WAY'
}

export type ForgotPasswordPayload = {
  cooldownSecondsRemaining: Scalars['Int']['output'];
  resetToken?: Maybe<Scalars['String']['output']>;
  success: Scalars['Boolean']['output'];
};

/** Map viewport for geo filtering: south-west and north-east corners in decimal degrees. */
export type GeoBoundsInput = {
  neLat: Scalars['Float']['input'];
  neLng: Scalars['Float']['input'];
  swLat: Scalars['Float']['input'];
  swLng: Scalars['Float']['input'];
};

/**
 * Identity verification progress for a worker. `NOT_STARTED` until the worker
 * begins identity checks; `PENDING` while checks are in review; `VERIFIED` once
 * approved. `worker.isVerified` no longer follows this alone (BE-163).
 */
export enum IdentityVerificationStatus {
  NotStarted = 'NOT_STARTED',
  Pending = 'PENDING',
  Verified = 'VERIFIED'
}

/**
 * One image upload (BE-83). PUT the file's bytes to `url`, then pass `uploadKey`
 * to `finalizeTaskImage`, `finalizeAvatarUpload` or `finalizePortfolioImage`.
 * The upload is private, and one that is never finalized is deleted after about
 * an hour.
 */
export type ImageUpload = {
  /** Pass this to the finalize mutation. */
  uploadKey: Scalars['String']['output'];
  /** Time-limited presigned PUT URL. Any Content-Type; the server reads the bytes. */
  url: Scalars['String']['output'];
};

export type LinkLoginMethodInput = {
  /**
   * `APPLE` only. The one-time authorization code, so deletion can revoke the
   * refresh token. Optional.
   */
  authorizationCode?: InputMaybe<Scalars['String']['input']>;
  /** `APPLE` only. Used to fill an empty profile name. The address comes from the token. */
  firstName?: InputMaybe<Scalars['String']['input']>;
  /** `APPLE` only. See `firstName`. */
  lastName?: InputMaybe<Scalars['String']['input']>;
  /** `GOOGLE` or `APPLE`. `PASSWORD` is `LOGIN_METHOD_NOT_SUPPORTED`. */
  method: LoginMethod;
  /** `APPLE` only. The raw nonce. Same rule as `LoginInput.nonce`. */
  nonce?: InputMaybe<Scalars['String']['input']>;
  /**
   * `GOOGLE`: Google ID token. `APPLE`: Sign in with Apple identity token.
   * Invalid or expired: `INVALID_OAUTH_TOKEN`.
   */
  oauthToken: Scalars['String']['input'];
};

/** A company whose AI models the agent in the admin panel can use (BE-174). */
export enum LlmProvider {
  Anthropic = 'ANTHROPIC',
  GoogleGemini = 'GOOGLE_GEMINI',
  Openai = 'OPENAI',
  Openrouter = 'OPENROUTER',
  Xai = 'XAI'
}

export type Location = {
  /** Free-text or structured address line when present. */
  address?: Maybe<Scalars['String']['output']>;
  /** Latitude in decimal degrees. */
  lat?: Maybe<Scalars['Float']['output']>;
  /** Longitude in decimal degrees. */
  lng?: Maybe<Scalars['Float']['output']>;
  /** Display or geocoding label (for example from Mapbox). */
  name?: Maybe<Scalars['String']['output']>;
};

export type LocationInput = {
  /** Free-text or structured address line when present. */
  address?: InputMaybe<Scalars['String']['input']>;
  /** Latitude in decimal degrees. */
  lat?: InputMaybe<Scalars['Float']['input']>;
  /** Longitude in decimal degrees. */
  lng?: InputMaybe<Scalars['Float']['input']>;
  /** Display or geocoding label (for example from Mapbox). */
  name?: InputMaybe<Scalars['String']['input']>;
};

export type LoginInput = {
  /**
   * `APPLE` only. The one-time authorization code from the sign-in. Exchanged
   * for a refresh token so account deletion can revoke it. Optional: sign-in
   * still works without it, and those accounts cannot be revoked at Apple.
   */
  authorizationCode?: InputMaybe<Scalars['String']['input']>;
  /** Cloudflare Turnstile token. Prefer this arg; API also accepts `x-captcha-token`. */
  captchaToken?: InputMaybe<Scalars['String']['input']>;
  /**
   * `GOOGLE` / `APPLE` only. Stored only when this sign-in creates the account;
   * ignored for an existing one. Optional for now (older app builds), so an
   * account made without it has no `termsAcceptedAt`.
   */
  consent?: InputMaybe<SignUpConsentInput>;
  email?: InputMaybe<Scalars['String']['input']>;
  /**
   * `APPLE` only: the name Apple returns to the client on the first authorization.
   * Used only when the account is created. The email always comes from the token.
   */
  firstName?: InputMaybe<Scalars['String']['input']>;
  /** `APPLE` only. See `firstName`. */
  lastName?: InputMaybe<Scalars['String']['input']>;
  method?: LoginMethod;
  /**
   * `APPLE` only. The raw nonce. The identity token's `nonce` claim must be the
   * SHA-256 hex of this value. A token that carries a nonce, or a raw value that
   * does not match, is `INVALID_OAUTH_TOKEN`. Clients that do not send one yet
   * can omit it; their tokens have no nonce claim.
   */
  nonce?: InputMaybe<Scalars['String']['input']>;
  /**
   * `GOOGLE`: Google ID token. `APPLE`: Sign in with Apple identity token (audience
   * = web Services ID or iOS bundle ID). Invalid or expired: `INVALID_OAUTH_TOKEN`.
   * A first Google / Apple login whose email matches an existing account links to it
   * only when that account's email is verified and the provider verified it too;
   * otherwise `OAUTH_LINK_REQUIRES_VERIFIED_EMAIL` (sign in with the password and
   * verify the email first). Email already linked to a different Google / Apple
   * account: `OAUTH_ACCOUNT_CONFLICT`. Linking a provider whose address is not the
   * account email is `linkLoginMethod`, while signed in. That keeps `email`.
   */
  oauthToken?: InputMaybe<Scalars['String']['input']>;
  password?: InputMaybe<Scalars['String']['input']>;
};

export enum LoginMethod {
  Apple = 'APPLE',
  Google = 'GOOGLE',
  Password = 'PASSWORD'
}

export type Mutation = {
  _empty?: Maybe<Scalars['String']['output']>;
  /** The other party agrees → CANCELLED. */
  acceptOrderCancellation: Order;
  /**
   * Accept a worker's PENDING quote on one of its slots and create the Order
   * (booked at that slot). One quote per task can be accepted; there is no
   * decline. Works from Messages with a flash's `quoteId` and a
   * `quote.proposedSlots` id. Every other quote stays PENDING with no flash or
   * log line of its own: those workers see `Task.bookingStatus` BOOKED, and
   * their quotes can be accepted if the task is reopened. Errors include
   * `QUOTE_NOT_PENDING`, `TASK_NOT_OPEN` (also while cancelled or booked),
   * `TASK_SUSPENDED`, and `COUNTERPARTY_SUSPENDED` (the quoting worker's
   * account is suspended).
   */
  acceptQuote: AcceptQuotePayload;
  /**
   * Worker submits a quote, or updates a pending quote by inserting another row
   * for the same task. The previous live quote for that worker and task becomes
   * EXPIRED. Free tier allows 3 distinct tasks per UTC month that still have a
   * non-EXPIRED quote created that month. Edits on a live quote do not use
   * another slot. After withdraw, that task no longer counts until quoted again.
   * Slashie Pro (paid or given in admin) bypasses the cap.
   * Blocked while this worker has an ACCEPTED quote on the task.
   * Every quote, new or updated, raises its own `QUOTE_RECEIVED` flash carrying it.
   * A suspended task: `TASK_SUSPENDED` for a worker who already quoted on it,
   * `TASK_NOT_FOUND` for anyone else.
   */
  addQuote: Quote;
  /**
   * Saves an AI provider's key for the agent in the admin panel (BE-174).
   * Nothing is sent to the provider. Errors: `LLM_KEY_LABEL_REQUIRED`,
   * `LLM_KEY_LABEL_TOO_LONG`, `LLM_KEY_INVALID` (not 12 to 1000 printable
   * characters without spaces), `LLM_KEY_MODEL_INVALID`,
   * `LLM_KEY_STORAGE_UNAVAILABLE` (this server has no encryption key, so
   * nothing was stored).
   */
  adminAddLlmKey: AdminLlmKey;
  /**
   * Makes an AI key (BE-165) and returns it once. `name` is 1 to 60 characters
   * after trimming. Signed-in admins only: a request made with an AI key gets
   * `AI_KEY_CANNOT_MANAGE_KEYS`. Errors: `AI_KEY_NAME_REQUIRED`,
   * `AI_KEY_NAME_TOO_LONG`.
   */
  adminCreateAiKey: AdminCreateAiKeyPayload;
  /**
   * Deletes test accounts and test tasks for good (BE-171), with everything
   * hanging off them: worker profiles, quotes, bookings, invitations,
   * conversations and messages, reviews, reports, feedback, saved workers,
   * blocks, push tokens and stored files. It cannot be undone.
   *
   * `token` is the one `adminDeletePlan` answered for the same input, so what
   * goes is exactly what was previewed: anything changed since is
   * `DELETE_PLAN_CHANGED`. A plan with `blockingTaskIds` is refused
   * (`DELETE_LEAVES_BROKEN_TASK`). Staff accounts are never deleted
   * (`DELETE_STAFF_REFUSED`).
   *
   * Not the erase a person asks for (`requestAccountDeletion`): nothing is
   * added to the blocked contacts, so the address can sign up again, and
   * Stripe, PostHog and Apple are not touched.
   */
  adminDeleteForGood: AdminDeleteResult;
  /**
   * Deletes a key for good (BE-174) and returns its id. When it was the
   * default, the newest key left becomes the default.
   */
  adminDeleteLlmKey: Scalars['ID']['output'];
  /**
   * Ends an admin-given Slashie Pro now (BE-117). A no-op when there is none.
   * Errors: `USER_NOT_FOUND`, `NOT_A_WORKER`.
   */
  adminEndWorkerPro: User;
  /**
   * The same as `adminEndWorkerPro`, under its old name.
   * @deprecated Use `adminEndWorkerPro` (BE-136).
   */
  adminEndWorkerUnlimited: User;
  /** Ops soft-hide. Keeps the row. Does not add the author review-then-delete flag. */
  adminHideReview: Review;
  /**
   * Records the result of a right to work check an admin did: a share code
   * checked on gov.uk (BE-158), or a British or Irish passport seen on a call or
   * in person (BE-174). Keeps who checked it and when. `expiresAt` is the end of
   * a time-limited right (null: no time limit; a British or Irish passport
   * proves a right with no end, even if the passport itself runs out).
   * `recheckAt` defaults to 30 days before it. The code and the date of birth to
   * check with are on the user's `worker.verification` and `dateOfBirth`.
   *
   * `method` is the check that was done, so a result is never recorded for
   * something else the worker sent in the meantime:
   * - omitted: whatever is waiting;
   * - `SHARE_CODE`: a share code must be waiting;
   * - `MANUAL_PASSPORT`: a manual check that is waiting, or, when nothing is
   *   waiting, a check done directly. Refused while a share code waits.
   *
   * Errors: `USER_NOT_FOUND`, `NOT_A_WORKER`, `RIGHT_TO_WORK_NOT_SUBMITTED`
   * (what was named, or anything at all, is not waiting),
   * `RIGHT_TO_WORK_SHARE_CODE_WAITING`, `RIGHT_TO_WORK_METHOD_INVALID` (a
   * provider records `PASSPORT` itself), `INVALID_RIGHT_TO_WORK_EXPIRY`,
   * `INVALID_RIGHT_TO_WORK_RECHECK`.
   */
  adminRecordRightToWorkCheck: User;
  /**
   * Writes the weekly analysis again now. Answers at once, usually with the state
   * `WRITING`; one that is being written already is left to finish. Signed-in
   * admins only: a request made with an AI key gets `AI_KEY_NOT_ALLOWED`.
   */
  adminRefreshWeeklyAnalysis: AdminWeeklyAnalysis;
  /**
   * Swaps the key itself for a new one from the same provider (BE-174). The old
   * one is gone for good; label, default model and default stay.
   */
  adminReplaceLlmKey: AdminLlmKey;
  /**
   * Revokes an AI key for good (BE-165). Any signed-in admin can revoke any
   * key; a request made with an AI key gets `AI_KEY_CANNOT_MANAGE_KEYS`.
   * Errors: `AI_KEY_NOT_FOUND`, `AI_KEY_ALREADY_REVOKED`.
   */
  adminRevokeAiKey: AdminAiKey;
  /**
   * Ops announcement as a flash in each recipient's `SYSTEM` thread, with push.
   *
   * Targets are the union of `userIds` and `cohortKeys`. Omitting both is rejected
   * (no push-to-all). `dryRun: true` returns the recipient count and an audit row
   * without writing flashes. Live sends are rate-limited.
   *
   * Errors: `FLASH_TARGET_REQUIRED`, `FLASH_USER_IDS_CAP`, `FLASH_RECIPIENT_CAP`,
   * `USER_NOT_FOUND`, `FLASH_TITLE_REQUIRED`, `FLASH_BODY_REQUIRED`,
   * `INVALID_FLASH_URL`, `ADMIN_FLASH_RATE_LIMITED`, `UNKNOWN_COHORT_KEY`, `NOT_ADMIN`.
   */
  adminSendSystemFlash: AdminSendSystemFlashPayload;
  /**
   * Suspend a task by Slashie, or lift that suspension (BE-108). See
   * `TaskSuspension`: the task leaves every public list, non-parties get
   * `NOT_FOUND`, and everything on it is frozen. Lifting it leaves a suspension
   * because the poster's account is suspended in place. Logs `TASK_SUSPENDED` /
   * `TASK_UNSUSPENDED` (reason `SLASHIE`); a call that changes nothing logs
   * nothing. Throws `TASK_NOT_FOUND`.
   */
  adminSetTaskSuspended: Task;
  /**
   * Disable (suspend) or re-enable a marketplace account. Login still succeeds
   * and returns `user.disabled: true`. `@auth` actions (except `Query.me`) throw
   * `ACCOUNT_DISABLED`. Password-reset tokens are cleared on disable.
   *
   * Disabling also suspends every task the user posted
   * (`Task.suspension.posterSuspended`, logged `TASK_SUSPENDED` with reason
   * `POSTER_SUSPENDED`) and freezes their quotes and bookings on other people's
   * tasks (`COUNTERPARTY_SUSPENDED` for the other party). Re-enabling lifts the
   * poster suspension (`TASK_UNSUSPENDED`) but not a suspension by Slashie.
   * Nothing else is rewritten either way.
   */
  adminSetUserDisabled: User;
  /**
   * Gives a worker Slashie Pro (unlimited quotes) until `until`, or with no end
   * when `until` is null, replacing any earlier one (BE-117). Their plan reads as
   * a paid Slashie Pro plan with no auto-renew; at `until` it goes back to Free. Nothing
   * changes in Stripe. Errors: `USER_NOT_FOUND`, `NOT_A_WORKER`,
   * `INVALID_PRO_UNTIL` (not in the future).
   */
  adminSetWorkerPro: User;
  /**
   * The same as `adminSetWorkerPro`, under its old name.
   * @deprecated Use `adminSetWorkerPro` (BE-136).
   */
  adminSetWorkerUnlimited: User;
  /**
   * Shows a review again that an admin hid (BE-184). The stars and words are as
   * they were, and it counts in the rating again. A review its author took away
   * stays away: `REVIEW_HIDDEN_BY_AUTHOR`. One that is not hidden comes back as
   * it is.
   */
  adminShowReview: Review;
  /** Set product-feedback status. Does not send the draft reply. */
  adminUpdateFeedbackStatus: Feedback;
  /**
   * Changes a key's label or default model, or makes it the default (BE-174).
   * Errors: `LLM_KEY_NOT_FOUND` and those of `adminAddLlmKey`.
   */
  adminUpdateLlmKey: AdminLlmKey;
  /**
   * Set report status for the ops inbox. Same `reports` collection as BE-40
   * `updateReportStatus` (env allowlist). Does not require ADMIN_EMAILS.
   */
  adminUpdateReportStatus: Report;
  /** God-mode task update for ops. Does not require poster ownership. */
  adminUpdateTask: Task;
  /** God-mode user update for ops. Safe fields only (name, contact, verification). */
  adminUpdateUser: User;
  /**
   * Helps write a task, before it is posted. Slashie Pro only. Errors:
   * `ASK_AI_OFF`, `PRO_REQUIRED`, `ASK_AI_QUESTION_REQUIRED`,
   * `ASK_AI_QUESTION_TOO_LONG`, `ASK_AI_RATE_LIMITED` (10 a minute),
   * `ASK_AI_DAILY_LIMIT` (100 a day), `ASK_AI_REFUSED` (the model will not help
   * with this), `ASK_AI_UNAVAILABLE` (try again).
   */
  askAiAboutTask: AskAiTaskReply;
  /**
   * Helps with one conversation: what was agreed, or what to answer. It reads the
   * task and the last messages that the viewer can see. Slashie Pro only. Errors:
   * as `askAiAboutTask`, and `FORBIDDEN` when the thread is not the viewer's.
   */
  askAiAboutThread: AskAiThreadReply;
  /**
   * Ask a worker to quote on one of the viewer's own OPEN tasks. The worker gets
   * a `QUOTE_INVITED` flash in the task's thread plus push; the owner sees the
   * same flash worded for them. Once per task and worker (also after the worker
   * dismissed it). Anyone may ask; the limits follow the account's Slashie Pro
   * (BE-149): 1 per task without it and 30 with it, and 10 or 60 per customer
   * in any rolling 24 hours.
   *
   * Errors: `TASK_NOT_FOUND`, `FORBIDDEN` (not the owner), `TASK_NOT_OPEN`,
   * `TASK_SUSPENDED`, `QUOTE_INVITE_ALREADY_SENT`, `QUOTE_INVITE_TASK_LIMIT`,
   * `QUOTE_INVITE_DAILY_LIMIT`, and `QUOTE_INVITE_NOT_AVAILABLE`: the one answer
   * for every reason a worker cannot be asked (block either way, opted out,
   * private or unfinished profile, suspended or disabled, the viewer
   * themself, or already quoted), so it never says which rule applied.
   */
  askWorkerToQuote: AskWorkerToQuotePayload;
  /**
   * Block a user: neither side can send messages to the other until unblocked.
   * Errors: `CANNOT_BLOCK_SELF`.
   */
  blockUser: Scalars['Boolean']['output'];
  /** Drop a pending email change. Earlier links for it stop working. */
  cancelEmailChange: Scalars['Boolean']['output'];
  /**
   * Either party ends the booking on their own, until 24 hours before the booked start
   * (`oneSidedCancelUntil`), while ACTIVE, RESCHEDULING or CANCEL_REQUESTED → CANCELLED.
   * Final: it cannot be undone, and a pending request goes with it. The other party is told
   * (`ORDER_CANCELLED`). Refused with `ORDER_CANCEL_WINDOW_CLOSED` inside the last 24 hours,
   * where only `requestOrderCancellation` applies (BE-125).
   */
  cancelOrder: Order;
  /** Drop a pending phone change. The saved number is untouched. */
  cancelPhoneChange: Scalars['Boolean']['output'];
  /** The requester withdraws their reschedule request → ACTIVE. */
  cancelRescheduleRequest: Order;
  /**
   * Cancel an open task owned by the current user. Pending quotes stay PENDING,
   * so `reopenTask` can bring them back, but none can be accepted while the task
   * is cancelled. Each worker with a pending quote gets a `TASK_CANCELLED` flash
   * carrying their quote. Errors: `TASK_HAS_ACCEPTED_QUOTE` (someone is booked),
   * `TASK_ALREADY_CANCELLED` (a repeat call; nothing more is logged),
   * `TASK_CHANGED` (it changed while cancelling; read it again),
   * `TASK_SUSPENDED`.
   */
  cancelTask: Task;
  /**
   * Replace the password while signed in. The current password is the re-auth
   * (login rate limit and lockout). Google / Apple-only accounts use
   * `setPassword`. Ends every other session (BE-102): tokens issued before now
   * stop working and open subscriptions close. Returns a new token for this
   * device; store it in place of the old one. Errors: `PASSWORD_NOT_SET`,
   * `INVALID_CREDENTIALS`, `WEAK_PASSWORD` (under 8 characters),
   * `PASSWORD_UNCHANGED`.
   */
  changePassword: AuthPayload;
  /** The other party picks one proposed slot → ACTIVE with the new booked time. */
  confirmReschedule: Order;
  /**
   * Submit product feedback. Auth optional. Rate-limited per IP and email.
   * Persists first, then sends an auto-ack (fail-open if email fails).
   */
  createFeedback: Feedback;
  /**
   * A new private upload for one image. Accepted images: JPEG, PNG, WebP,
   * HEIC/HEIF and AVIF, up to 15 MB and 100 megapixels.
   */
  createImageUpload: ImageUpload;
  /**
   * Submit a report against a task, worker profile, user, or review. Auth required.
   * Rate-limited per user and IP. Rejects self-reports and unknown targets.
   */
  createReport: Report;
  /**
   * Submit the caller's one review for a COMPLETED order. Open to either party,
   * not a founding cohort. Rate-limited to 10 reviews per account per UTC day.
   * `createReview`, `updateReview` and `hideReview` are refused while the
   * booking is frozen (BE-108): `TASK_SUSPENDED` (its task is suspended) or
   * `COUNTERPARTY_SUSPENDED` (the other party's account is).
   */
  createReview: Review;
  /** Create a task (customer \"post a task\"). Requires authentication via request header. */
  createTask: Task;
  /**
   * Open Stripe Customer Portal for the account's Slashie Pro. Requires a Stripe
   * customer (`BILLING_CUSTOMER_REQUIRED`).
   */
  createWorkerBillingPortal: PortalSessionPayload;
  /**
   * Start Stripe Checkout for the account's Slashie Pro (BE-145: Pro belongs to
   * the account). For now only a worker who has finished setup may subscribe:
   * anyone else gets `WORKER_SETUP_REQUIRED` (`membership.canUpgrade` is false).
   * `ALREADY_SUBSCRIBED` while Pro is live; `CHECKOUT_NOT_ALLOWED` otherwise.
   *
   * `promoCode` (BE-140): a code typed on our page. Without a trial it is applied
   * at Checkout; with one it is saved and added as the trial ends. A code that
   * can't be used fails with `PROMO_CODE_INVALID` (`extensions.problem` is a
   * `PromoCodeProblem`); checks are limited as for `checkPromoCode`. With no
   * code, Stripe's own code field shows only when there's no trial.
   */
  createWorkerSubscriptionCheckout: CheckoutSessionPayload;
  /** The other party refuses → back to ACTIVE (or stays CONFLICT). */
  declineOrderCancellation: Order;
  /**
   * The other party rejects the request → ACTIVE with the old booked time. Apps from
   * BE-125 on no longer offer it (they counter-propose instead); kept for installed apps.
   */
  declineReschedule: Order;
  /**
   * The invited worker chooses "Not for me". Silent: no flash, no push, the
   * customer is not told. Idempotent. Error: `QUOTE_INVITE_NOT_FOUND` (no
   * invitation for this worker on that task).
   */
  dismissQuoteInvitation: DismissQuoteInvitationPayload;
  /**
   * The customer disputes the invoice with a reason (BE-155): it is marked disputed and the
   * worker is told (`INVOICE_DISPUTED`). No status changes: an unpaid invoice can still be
   * replaced or marked paid, and a paid one stays paid. Reviews open for both parties.
   * Errors: `FORBIDDEN` (not the customer), `INVOICE_REQUIRED`, `INVOICE_ALREADY_DISPUTED`,
   * `INVOICE_DISPUTE_REASON_REQUIRED`, `INVOICE_DISPUTE_REASON_TOO_LONG` (500 characters),
   * `ORDER_CANCELLED`.
   */
  disputeOrderInvoice: Order;
  /**
   * Converts an upload into the caller's avatar (JPEG, long edge at most
   * 1024 px, metadata removed), sets `avatarUrl` and deletes the previous
   * uploaded avatar. Errors: `UPLOAD_NOT_FOUND`, `IMAGE_TOO_LARGE`,
   * `UNSUPPORTED_IMAGE`.
   */
  finalizeAvatarUpload: User;
  /**
   * Converts an upload into one of the caller's worker portfolio photos and
   * returns its public URL (BE-120). Stored as a JPEG on our own storage:
   * oriented, long edge at most 2048 px, all metadata (GPS included) removed.
   * The photo is on the profile once that URL is saved in `portfolioUrls`
   * (`saveWorkerSetupStep` `verify.portfolio`, or `updateWorkerProfile`), up to
   * 12. A photo dropped from `portfolioUrls` is deleted; an upload that is never
   * saved is deleted after about an hour. Needs a worker profile. Errors:
   * `UPLOAD_NOT_FOUND`, `IMAGE_TOO_LARGE`, `UNSUPPORTED_IMAGE`, `NOT_A_WORKER`,
   * `TOO_MANY_PORTFOLIO_UPLOADS` (36 photos already stored for this worker).
   */
  finalizePortfolioImage: Scalars['String']['output'];
  /**
   * Converts an upload into task photo `index` (0 to 9) and returns its public
   * URL. Stored as a JPEG: oriented, long edge at most 2048 px, all metadata
   * (GPS included) removed. Replaces any earlier photo in that slot. Task poster
   * only, while the task is OPEN or DRAFT. Errors: `UPLOAD_NOT_FOUND`,
   * `IMAGE_TOO_LARGE`, `UNSUPPORTED_IMAGE`, `INVALID_INDEX`, `TASK_NOT_FOUND`,
   * `FORBIDDEN_TASK_UPLOAD`, `TASK_NOT_EDITABLE`, `TASK_SUSPENDED`.
   */
  finalizeTaskImage: Scalars['String']['output'];
  forgotPassword: ForgotPasswordPayload;
  /**
   * Author soft-hide. The row stays for audit and the one-review slot stays used.
   * Flags REVIEW_THEN_DELETE for the ops queue.
   */
  hideReview: Review;
  /**
   * Link Google or Apple to the signed-in account from the login method page.
   *
   * The account email stays as it is. The provider address, including an Apple
   * Hide My Email relay, is stored only as `googleLoginEmail` or
   * `appleLoginEmail`. A blank account email is filled from the provider. A new
   * Google or Apple sign-in (no account yet) still uses `loginWithMethod`, which
   * copies the provider address into `email`.
   *
   * `PASSWORD` is `LOGIN_METHOD_NOT_SUPPORTED`. A bad token is
   * `INVALID_OAUTH_TOKEN`. That Google or Apple account already on someone else,
   * or a different one already on this account, is `OAUTH_ACCOUNT_CONFLICT`.
   * Apple's first link must include the address (`APPLE_EMAIL_REQUIRED`).
   */
  linkLoginMethod: User;
  login: AuthPayload;
  loginWithMethod: AuthPayload;
  /**
   * Retired (BE-155): always `ORDER_CLOSE_RETIRED`. A booking completes when the
   * worker's invoice is paid. Kept so an installed app gets an error it can show.
   * @deprecated Retired (BE-155). Use the invoice mutations.
   */
  markOrderDone: Order;
  /**
   * Retired (BE-155): always `ORDER_CLOSE_RETIRED`. Use `requestOrderCancellation`
   * for a job that did not happen.
   * @deprecated Retired (BE-155). Use `requestOrderCancellation`.
   */
  markOrderFailed: Order;
  /**
   * The booked worker marks the invoice paid (BE-155): the order is COMPLETED, both parties
   * are told (`INVOICE_PAID`) and asked to review. Final.
   * Errors: `FORBIDDEN`, `INVOICE_REQUIRED` (none sent), `INVOICE_ALREADY_PAID`,
   * `ORDER_NOT_ACTIVE`.
   */
  markOrderInvoicePaid: Order;
  /**
   * The booked worker says they are on the way (BE-180), and about how far away they are:
   * 10, 20 or 30 `minutes`, or none for longer or not sure. The customer is told
   * (`WORKER_ON_THE_WAY`). No status changes. From 3 hours before the booked start until 12
   * hours after it, once for each booked time: a confirmed reschedule allows it again.
   * Errors: `FORBIDDEN` (not the worker), `ORDER_NOT_ACTIVE` (a request is pending, or the
   * order is over), `ON_THE_WAY_TOO_EARLY`, `ON_THE_WAY_TOO_LATE` (12 hours have passed, or
   * an invoice is sent), `ON_THE_WAY_ALREADY_SENT`, `ON_THE_WAY_MINUTES_INVALID`.
   */
  markOrderOnTheWay: Order;
  /** Mark everything in the thread read for the viewer. */
  markThreadRead: Thread;
  /**
   * Create a password account. `@slashie.app` is reserved (`EMAIL_DOMAIN_RESERVED`);
   * staff sign in with Google or Apple.
   */
  register: AuthPayload;
  /**
   * Register or refresh a device push token for the authenticated user.
   * Upserts by token so the same device can move between accounts.
   */
  registerDevicePushToken: DevicePushToken;
  /**
   * Register or refresh a browser Web Push subscription for the authenticated user.
   * Upserts by `endpoint` so the same browser can move between accounts.
   * Keys are stored server-side and are not returned.
   *
   * Errors: `INVALID_WEB_PUSH_SUBSCRIPTION`.
   */
  registerWebPushSubscription: WebPushSubscription;
  /**
   * Reopen one of your tasks for quotes (BE-108, BE-113); `Task.canReopen` says
   * when it would succeed. Three cases:
   * - A CANCELLED task goes back to OPEN.
   * - A booked task (AWARDED) whose booking was cancelled (both agreed, or both
   *   marked it failed), with no live or completed booking: the task goes back
   *   to OPEN and that booking's quote becomes CLOSED.
   * - A booked task (AWARDED, live order) whose booked worker's account is
   *   suspended (`Order.counterpartySuspension.canReopen`): the order becomes
   *   CANCELLED (`ORDER_CANCELLED`), that worker's quote CLOSED, and the task
   *   OPEN.
   * Every other quote stayed PENDING, so it can be accepted again; withdrawn
   * and closed ones cannot. Logs `TASK_REOPENED`, and each worker with a
   * pending quote gets a `TASK_REOPENED` flash carrying it. Errors:
   * `TASK_NOT_FOUND`, `FORBIDDEN` (not the owner), `TASK_SUSPENDED` (a
   * suspended task cannot be reopened), `TASK_ALREADY_OPEN` (OPEN or DRAFT),
   * `WORKER_NOT_SUSPENDED` (a live booking whose worker's account is active:
   * cancel the booking first), `TASK_NOT_REOPENABLE` (anything else, such as a
   * completed booking), `TASK_CHANGED` (it changed while reopening; read it
   * again).
   */
  reopenTask: Task;
  /**
   * Delete my account. The account is disabled straight away and anonymised 30
   * days later unless restored. Open tasks are cancelled and pending quotes
   * withdrawn (they stay that way after a restore). The other side is told as
   * for `cancelTask` and `withdrawQuote`: each worker with a pending quote on a
   * cancelled task gets `TASK_CANCELLED`, and each task owner gets
   * `QUOTE_WITHDRAWN`. Emails a confirmation now, a reminder around day 25, and
   * a notice when done.
   *
   * Re-auth: password accounts must pass `password` (behind the login rate limit
   * and lockout; wrong: `INVALID_CREDENTIALS`). Google / Apple-only accounts must
   * have signed in within the last 10 minutes (`REAUTH_REQUIRED`).
   * Blocked while any of my orders is ACTIVE, RESCHEDULING, CANCEL_REQUESTED or
   * CONFLICT: `ACCOUNT_HAS_LIVE_ORDERS`.
   */
  requestAccountDeletion: User;
  /**
   * Start an email change (password accounts only). Stores `pendingEmail`, emails
   * a verify link to it, and notifies the current address. `email` changes only
   * when the link is used (`verifyEmail`). Errors: `EMAIL_CHANGE_NOT_ALLOWED`
   * (Google- or Apple-only account), `INVALID_CREDENTIALS` (behind the login rate limit and
   * lockout), `INVALID_EMAIL`, `EMAIL_UNCHANGED`, `EMAIL_DOMAIN_RESERVED`
   * (`@slashie.app`), `EMAIL_OR_PHONE_IN_USE`,
   * `RESEND_VERIFICATION_RATE_LIMITED`.
   */
  requestEmailChange: Scalars['Boolean']['output'];
  /**
   * Either party asks to cancel while the order is ACTIVE (→ CANCEL_REQUESTED) or in a retired
   * CONFLICT; the other party has to agree. Apps offer it from 24 hours before the booked start
   * (`cancelOrder` before that), and after the booked start too (BE-155): it is how a job that
   * did not happen is closed. A request made before the booked start lapses at it; one made
   * after it waits until it is answered or withdrawn. Refused once the invoice is paid.
   */
  requestOrderCancellation: Order;
  /**
   * Either party, before the booked start, while ACTIVE: propose 1-2 new slots → RESCHEDULING.
   * While the other party's reschedule request is pending, this is a counter-proposal: the
   * new slots replace it, and the other party is asked instead (BE-125).
   */
  requestReschedule: Order;
  /**
   * Asks for a manual right to work check, for a worker with a British or Irish
   * passport (BE-174), who cannot get a share code. Nothing is uploaded: an
   * admin gets in touch, sees the passport on a call or in person, and records
   * the result. It waits as `PENDING`, in place of a share code that was
   * waiting. Asked again while it waits, it changes nothing. Asked while a
   * verified right is due a recheck, it is kept as a renewal and the worker
   * stays verified. Errors: `NOT_A_WORKER`, `RIGHT_TO_WORK_PASSPORT_UNAVAILABLE`
   * (`rightToWork.passportAvailable` is false; nothing changed),
   * `RIGHT_TO_WORK_ALREADY_VERIFIED`.
   */
  requestWorkerManualRightToWorkCheck: Worker;
  /**
   * Resend the verification email. Goes to `pendingEmail` when an email change is
   * waiting, otherwise to the unverified `email`. Rate-limited (max once per 2 minutes):
   * `RESEND_VERIFICATION_RATE_LIMITED`.
   */
  resendVerificationEmail: Scalars['Boolean']['output'];
  /**
   * Set a new password from the emailed reset link. Ends every session that
   * existed before (BE-102) and returns a token for this device.
   */
  resetPassword: AuthPayload;
  /**
   * Cancel a pending account deletion (after a normal sign-in). Allowed while
   * the account is disabled for deletion. No deletion pending: returns the user
   * unchanged.
   */
  restoreAccount: User;
  /** Save this worker to the viewer's list. Idempotent; cannot save yourself. */
  saveWorker: Worker;
  /**
   * Incremental worker onboarding save. Upserts a draft worker row and merges `setupProgress`.
   * Each sub-step validates its fields before marking complete.
   * Workers who have already completed setup can replay sub-steps to edit their
   * profile: the data is validated and saved, but setup progress and directory
   * visibility are untouched.
   */
  saveWorkerSetupStep: Worker;
  /**
   * Send a chat message in a task thread. Only the owner and the accepted worker
   * can send, once a quote is accepted (or an order exists); it never locks again.
   * Errors: `MESSAGE_EMPTY`, `MESSAGE_TOO_LONG` (2000 characters), `FORBIDDEN`
   * (not the owner or accepted worker, or a system thread), `MESSAGE_LOCKED` (no
   * accepted quote yet), `MESSAGE_BLOCKED` (either side blocked the other),
   * `MESSAGE_RATE_LIMITED`, `TASK_SUSPENDED`, `COUNTERPARTY_SUSPENDED` (the
   * other party's account is suspended).
   */
  sendMessage: ThreadItem;
  /**
   * The booked worker sends the invoice, or replaces the one sent (BE-155). From the booked
   * start, while the order is ACTIVE (or a retired CONFLICT, which becomes ACTIVE). The
   * customer is told (`INVOICE_SENT`). A replacement clears a dispute.
   * Errors: `FORBIDDEN` (not the worker), `ORDER_NOT_STARTED`, `ORDER_NOT_ACTIVE` (a request
   * is pending, or the order is over), `INVOICE_ALREADY_PAID`, `INVOICE_AMOUNT_INVALID`,
   * `INVOICE_NOTE_TOO_LONG`, `INVOICE_PAYMENT_METHOD_REQUIRED`, `INVOICE_LIMIT_REACHED` (sent
   * 10 times on this order).
   */
  sendOrderInvoice: Order;
  /**
   * Send a 6-digit SMS code (Twilio Verify) to `phone` and hold it as `pendingPhone`.
   * The saved number and its verification stay live until `verifyPhone`. Works
   * for first-time verification (the saved number) and for changing a verified
   * number. Returns true without sending when `phone` is the already verified
   * number. Replacing a verified number requires `password`, or a sign-in in the
   * last 10 minutes when the account has no password (`REAUTH_REQUIRED`), and
   * texts the old number. Errors: `EMAIL_OR_PHONE_IN_USE`,
   * `PHONE_VERIFICATION_RATE_LIMITED` (3 sends per hour per user),
   * `INVALID_CREDENTIALS`, `REAUTH_REQUIRED`.
   */
  sendPhoneVerification: Scalars['Boolean']['output'];
  /**
   * Add a password to a Google / Apple-only account. The sign-in must be from
   * the last 10 minutes (`REAUTH_REQUIRED`). Errors: `PASSWORD_ALREADY_SET`,
   * `WEAK_PASSWORD`.
   */
  setPassword: User;
  /**
   * Saves how the worker prefers to be paid (BE-155): one or more of Cash, Bank
   * transfer and Pay by card. Unknown values are dropped; an empty list clears
   * the choice. Errors: `NOT_A_WORKER`.
   */
  setWorkerPaymentMethods: Worker;
  /**
   * Saves the worker's National Insurance number or UTR (BE-159), replacing any
   * on file. Stored encrypted; read back only as `worker.taxDetails`. Errors:
   * `NOT_A_WORKER`, `DATE_OF_BIRTH_REQUIRED`, `TAX_DETAILS_NI_NUMBER_INVALID`,
   * `TAX_DETAILS_UTR_INVALID`, `TAX_DETAILS_UNAVAILABLE` (this server cannot
   * store them safely yet; nothing was saved).
   */
  setWorkerTaxDetails: Worker;
  /**
   * Pick the title shown with this worker (BE-130), or clear it with null.
   * Picking one needs Slashie Pro: `PRO_REQUIRED` otherwise.
   * Clearing always works. No worker profile: `NOT_A_WORKER`.
   */
  setWorkerTitle: Worker;
  /**
   * Opens an ID or passport check with the provider (BE-158). No provider is
   * connected yet, so this returns `VERIFICATION_PROVIDER_UNAVAILABLE`. Errors:
   * `NOT_A_WORKER`.
   */
  startWorkerVerificationCheck: WorkerVerificationSession;
  /**
   * Sends a right to work share code to be checked by hand (BE-158). It waits
   * as `PENDING` until an admin records the result. Sent while a verified right
   * is due a recheck, it is kept as a renewal and the worker stays verified.
   * Errors: `NOT_A_WORKER`, `RIGHT_TO_WORK_SHARE_CODE_INVALID` (nine characters
   * starting with W), `DATE_OF_BIRTH_REQUIRED`,
   * `RIGHT_TO_WORK_ALREADY_VERIFIED`, `VERIFICATION_UNAVAILABLE` (this server
   * cannot store it safely yet; nothing was saved).
   */
  submitWorkerRightToWorkShareCode: Worker;
  /**
   * Force Stripe subscription reconcile and return the account's fresh membership
   * (e.g. after Checkout return).
   */
  syncWorkerBilling: WorkerMembership;
  unblockUser: Scalars['Boolean']['output'];
  /**
   * Remove Google or Apple from the signed-in account. The account email stays.
   * `PASSWORD` is `LOGIN_METHOD_NOT_SUPPORTED`. Refuses when it would leave no
   * password and no other provider (`LAST_LOGIN_METHOD`): set a password or keep
   * the other provider first. Already unlinked: returns the user unchanged.
   */
  unlinkLoginMethod: User;
  /**
   * Unregister a device push token owned by the authenticated user.
   * Returns true when a matching active token was removed/deactivated.
   */
  unregisterDevicePushToken: Scalars['Boolean']['output'];
  /**
   * Unregister a Web Push subscription owned by the authenticated user.
   * Returns true when a matching active subscription was deactivated.
   */
  unregisterWebPushSubscription: Scalars['Boolean']['output'];
  /** Remove this worker from the viewer's list. Idempotent. */
  unsaveWorker: Worker;
  /**
   * Turn marketing email off from the link in a marketing email. No login. Safe
   * to repeat. The token never expires. The same token also works as a one-click
   * `POST /unsubscribe?token=` (RFC 8058, used by mail apps).
   * Errors: `INVALID_UNSUBSCRIBE_TOKEN`.
   */
  unsubscribeMarketingEmails: Scalars['Boolean']['output'];
  updateMyProfile: User;
  updateMySettings: User;
  /**
   * Env-allowlist ops: set report status. Requires ADMIN_USER_IDS or
   * ADMIN_EMAILS. Prefer `adminUpdateReportStatus` (`@admin`) for the panel.
   */
  updateReportStatus: Report;
  /**
   * Change stars and/or comment within 48 hours of submit. Rejected after that,
   * and rejected once the review is hidden.
   */
  updateReview: Review;
  /**
   * Amend an existing task owned by the current user. Only allowed while the task
   * is `OPEN`/`DRAFT`; partial update (only provided fields change).
   * Suspended: `TASK_SUSPENDED`.
   */
  updateTask: Task;
  /**
   * Edit a finished worker profile in one call. Same checks as replaying
   * `saveWorkerSetupStep` for details, bio, skills, experience, location,
   * travel and portfolio. Setup progress stays complete. A draft is
   * `WORKER_SETUP_INCOMPLETE` — finish setup with `saveWorkerSetupStep`.
   */
  updateWorkerProfile: Worker;
  /**
   * Complete email verification from the signed link (`/verify-email?token=...`).
   * Returns a fresh session token with `emailVerified: true`. Idempotent when already verified.
   *
   * A link for the account's `pendingEmail` completes an email change: `email`
   * becomes the pending address, the old address gets a notice. A link for an
   * address that is neither the email nor the pending email (cancelled or
   * replaced): `EMAIL_MISMATCH`. Address taken meanwhile: `EMAIL_OR_PHONE_IN_USE`.
   * A pending `@slashie.app` address: `EMAIL_DOMAIN_RESERVED`.
   */
  verifyEmail: AuthPayload;
  /**
   * Submit the SMS code sent to `pendingPhone`. On approval the pending number
   * becomes `profile.contactNumber` with `phoneVerifiedAt` set. Errors:
   * `PHONE_VERIFICATION_NOT_REQUESTED`, `INVALID_OR_EXPIRED_VERIFICATION`,
   * `EMAIL_OR_PHONE_IN_USE` (number taken since the code was sent).
   */
  verifyPhone: Scalars['Boolean']['output'];
  /** The requester withdraws their cancellation request. */
  withdrawOrderCancellation: Order;
  /**
   * Worker withdraws their own pending quote before it is accepted, also while
   * another worker is booked. That quote becomes WITHDRAWN (any older live
   * versions EXPIRED), and the owner and worker get a `QUOTE_WITHDRAWN` flash;
   * while `Task.bookingStatus` is BOOKED or COMPLETED only the worker does, so
   * the owner hears nothing (BE-116).
   * Accepted quotes cannot be withdrawn. The task drops out of the worker
   * pipeline and `Task.quotes`, and stops counting toward the monthly quote
   * limit. A later `addQuote` inserts a new PENDING row.
   * Suspended task: `TASK_SUSPENDED`.
   */
  withdrawQuote: Quote;
};


export type MutationAcceptOrderCancellationArgs = {
  orderId: Scalars['ID']['input'];
};


export type MutationAcceptQuoteArgs = {
  input: AcceptQuoteInput;
};


export type MutationAddQuoteArgs = {
  input: AddQuoteInput;
};


export type MutationAdminAddLlmKeyArgs = {
  input: AdminAddLlmKeyInput;
};


export type MutationAdminCreateAiKeyArgs = {
  name: Scalars['String']['input'];
};


export type MutationAdminDeleteForGoodArgs = {
  input: AdminDeleteInput;
  token: Scalars['String']['input'];
};


export type MutationAdminDeleteLlmKeyArgs = {
  id: Scalars['ID']['input'];
};


export type MutationAdminEndWorkerProArgs = {
  userId: Scalars['ID']['input'];
};


export type MutationAdminEndWorkerUnlimitedArgs = {
  userId: Scalars['ID']['input'];
};


export type MutationAdminHideReviewArgs = {
  id: Scalars['ID']['input'];
};


export type MutationAdminRecordRightToWorkCheckArgs = {
  expiresAt?: InputMaybe<Scalars['DateTime']['input']>;
  method?: InputMaybe<RightToWorkMethod>;
  passed: Scalars['Boolean']['input'];
  recheckAt?: InputMaybe<Scalars['DateTime']['input']>;
  userId: Scalars['ID']['input'];
};


export type MutationAdminReplaceLlmKeyArgs = {
  id: Scalars['ID']['input'];
  key: Scalars['String']['input'];
};


export type MutationAdminRevokeAiKeyArgs = {
  id: Scalars['ID']['input'];
};


export type MutationAdminSendSystemFlashArgs = {
  input: AdminSendSystemFlashInput;
};


export type MutationAdminSetTaskSuspendedArgs = {
  id: Scalars['ID']['input'];
  suspended: Scalars['Boolean']['input'];
};


export type MutationAdminSetUserDisabledArgs = {
  disabled: Scalars['Boolean']['input'];
  id: Scalars['ID']['input'];
};


export type MutationAdminSetWorkerProArgs = {
  until?: InputMaybe<Scalars['DateTime']['input']>;
  userId: Scalars['ID']['input'];
};


export type MutationAdminSetWorkerUnlimitedArgs = {
  until?: InputMaybe<Scalars['DateTime']['input']>;
  userId: Scalars['ID']['input'];
};


export type MutationAdminShowReviewArgs = {
  id: Scalars['ID']['input'];
};


export type MutationAdminUpdateFeedbackStatusArgs = {
  id: Scalars['ID']['input'];
  status: FeedbackStatus;
};


export type MutationAdminUpdateLlmKeyArgs = {
  id: Scalars['ID']['input'];
  input: AdminUpdateLlmKeyInput;
};


export type MutationAdminUpdateReportStatusArgs = {
  id: Scalars['ID']['input'];
  status: ReportStatus;
};


export type MutationAdminUpdateTaskArgs = {
  id: Scalars['ID']['input'];
  input: AdminUpdateTaskInput;
};


export type MutationAdminUpdateUserArgs = {
  id: Scalars['ID']['input'];
  input: AdminUpdateUserInput;
};


export type MutationAskAiAboutTaskArgs = {
  input: AskAiAboutTaskInput;
};


export type MutationAskAiAboutThreadArgs = {
  input: AskAiAboutThreadInput;
};


export type MutationAskWorkerToQuoteArgs = {
  taskId: Scalars['ID']['input'];
  workerUserId: Scalars['ID']['input'];
};


export type MutationBlockUserArgs = {
  userId: Scalars['ID']['input'];
};


export type MutationCancelOrderArgs = {
  orderId: Scalars['ID']['input'];
};


export type MutationCancelRescheduleRequestArgs = {
  orderId: Scalars['ID']['input'];
};


export type MutationCancelTaskArgs = {
  taskId: Scalars['ID']['input'];
};


export type MutationChangePasswordArgs = {
  currentPassword: Scalars['String']['input'];
  newPassword: Scalars['String']['input'];
};


export type MutationConfirmRescheduleArgs = {
  orderId: Scalars['ID']['input'];
  slotId: Scalars['ID']['input'];
};


export type MutationCreateFeedbackArgs = {
  input: CreateFeedbackInput;
};


export type MutationCreateReportArgs = {
  input: CreateReportInput;
};


export type MutationCreateReviewArgs = {
  input: CreateReviewInput;
};


export type MutationCreateTaskArgs = {
  input: CreateTaskInput;
};


export type MutationCreateWorkerBillingPortalArgs = {
  returnUrl: Scalars['String']['input'];
};


export type MutationCreateWorkerSubscriptionCheckoutArgs = {
  cancelUrl: Scalars['String']['input'];
  promoCode?: InputMaybe<Scalars['String']['input']>;
  successUrl: Scalars['String']['input'];
};


export type MutationDeclineOrderCancellationArgs = {
  orderId: Scalars['ID']['input'];
};


export type MutationDeclineRescheduleArgs = {
  orderId: Scalars['ID']['input'];
};


export type MutationDismissQuoteInvitationArgs = {
  taskId: Scalars['ID']['input'];
};


export type MutationDisputeOrderInvoiceArgs = {
  orderId: Scalars['ID']['input'];
  reason: Scalars['String']['input'];
};


export type MutationFinalizeAvatarUploadArgs = {
  uploadKey: Scalars['String']['input'];
};


export type MutationFinalizePortfolioImageArgs = {
  uploadKey: Scalars['String']['input'];
};


export type MutationFinalizeTaskImageArgs = {
  index: Scalars['Int']['input'];
  taskId: Scalars['ID']['input'];
  uploadKey: Scalars['String']['input'];
};


export type MutationForgotPasswordArgs = {
  captchaToken?: InputMaybe<Scalars['String']['input']>;
  email: Scalars['String']['input'];
};


export type MutationHideReviewArgs = {
  id: Scalars['ID']['input'];
};


export type MutationLinkLoginMethodArgs = {
  input: LinkLoginMethodInput;
};


export type MutationLoginArgs = {
  captchaToken?: InputMaybe<Scalars['String']['input']>;
  email: Scalars['String']['input'];
  method?: LoginMethod;
  password: Scalars['String']['input'];
};


export type MutationLoginWithMethodArgs = {
  input: LoginInput;
};


export type MutationMarkOrderDoneArgs = {
  orderId: Scalars['ID']['input'];
};


export type MutationMarkOrderFailedArgs = {
  orderId: Scalars['ID']['input'];
  reason: OrderFailedReason;
};


export type MutationMarkOrderInvoicePaidArgs = {
  orderId: Scalars['ID']['input'];
};


export type MutationMarkOrderOnTheWayArgs = {
  minutes?: InputMaybe<Scalars['Int']['input']>;
  orderId: Scalars['ID']['input'];
};


export type MutationMarkThreadReadArgs = {
  threadId: Scalars['ID']['input'];
};


export type MutationRegisterArgs = {
  captchaToken?: InputMaybe<Scalars['String']['input']>;
  consent?: InputMaybe<SignUpConsentInput>;
  contactNumber?: InputMaybe<Scalars['String']['input']>;
  email: Scalars['String']['input'];
  name?: InputMaybe<Scalars['String']['input']>;
  password: Scalars['String']['input'];
};


export type MutationRegisterDevicePushTokenArgs = {
  platform?: InputMaybe<PushPlatform>;
  token: Scalars['String']['input'];
};


export type MutationRegisterWebPushSubscriptionArgs = {
  input: RegisterWebPushSubscriptionInput;
};


export type MutationReopenTaskArgs = {
  taskId: Scalars['ID']['input'];
};


export type MutationRequestAccountDeletionArgs = {
  password?: InputMaybe<Scalars['String']['input']>;
};


export type MutationRequestEmailChangeArgs = {
  newEmail: Scalars['String']['input'];
  password: Scalars['String']['input'];
};


export type MutationRequestOrderCancellationArgs = {
  orderId: Scalars['ID']['input'];
};


export type MutationRequestRescheduleArgs = {
  orderId: Scalars['ID']['input'];
  proposedSlots: Array<TimeSlotInput>;
};


export type MutationResetPasswordArgs = {
  newPassword: Scalars['String']['input'];
  token: Scalars['String']['input'];
};


export type MutationSaveWorkerArgs = {
  workerId: Scalars['ID']['input'];
};


export type MutationSaveWorkerSetupStepArgs = {
  input: SaveWorkerSetupStepInput;
};


export type MutationSendMessageArgs = {
  body: Scalars['String']['input'];
  threadId: Scalars['ID']['input'];
};


export type MutationSendOrderInvoiceArgs = {
  input?: InputMaybe<SendOrderInvoiceInput>;
  orderId: Scalars['ID']['input'];
};


export type MutationSendPhoneVerificationArgs = {
  password?: InputMaybe<Scalars['String']['input']>;
  phone: Scalars['String']['input'];
};


export type MutationSetPasswordArgs = {
  newPassword: Scalars['String']['input'];
};


export type MutationSetWorkerPaymentMethodsArgs = {
  methods: Array<TaskPaymentMethod>;
};


export type MutationSetWorkerTaxDetailsArgs = {
  input: SetWorkerTaxDetailsInput;
};


export type MutationSetWorkerTitleArgs = {
  title?: InputMaybe<WorkerPrimaryCategory>;
};


export type MutationStartWorkerVerificationCheckArgs = {
  check: WorkerProviderCheck;
};


export type MutationSubmitWorkerRightToWorkShareCodeArgs = {
  shareCode: Scalars['String']['input'];
};


export type MutationUnblockUserArgs = {
  userId: Scalars['ID']['input'];
};


export type MutationUnlinkLoginMethodArgs = {
  method: LoginMethod;
};


export type MutationUnregisterDevicePushTokenArgs = {
  token: Scalars['String']['input'];
};


export type MutationUnregisterWebPushSubscriptionArgs = {
  endpoint: Scalars['String']['input'];
};


export type MutationUnsaveWorkerArgs = {
  workerId: Scalars['ID']['input'];
};


export type MutationUnsubscribeMarketingEmailsArgs = {
  token: Scalars['String']['input'];
};


export type MutationUpdateMyProfileArgs = {
  input: UpdateMyProfileInput;
};


export type MutationUpdateMySettingsArgs = {
  input: UpdateMySettingsInput;
};


export type MutationUpdateReportStatusArgs = {
  id: Scalars['ID']['input'];
  status: ReportStatus;
};


export type MutationUpdateReviewArgs = {
  id: Scalars['ID']['input'];
  input: UpdateReviewInput;
};


export type MutationUpdateTaskArgs = {
  input: UpdateTaskInput;
  taskId: Scalars['ID']['input'];
};


export type MutationUpdateWorkerProfileArgs = {
  input: UpdateWorkerProfileInput;
};


export type MutationVerifyEmailArgs = {
  token: Scalars['String']['input'];
};


export type MutationVerifyPhoneArgs = {
  code: Scalars['String']['input'];
};


export type MutationWithdrawOrderCancellationArgs = {
  orderId: Scalars['ID']['input'];
};


export type MutationWithdrawQuoteArgs = {
  quoteId: Scalars['ID']['input'];
};

export type MyOrdersFilter = {
  role?: InputMaybe<OrderPartyRole>;
  status?: InputMaybe<Array<OrderStatus>>;
};

/**
 * My Tasks hub buckets on `/tasks`.
 *
 * `OPEN` is posted drafts/open tasks, or a pending quote on an open task nobody else has been awarded.
 * `BOOKED` is awarded or in-progress work, including an accepted quote or an active order.
 * `COMPLETED` is finished, confirmed, cancelled, or otherwise closed for this viewer.
 */
export enum MyTaskHubSection {
  Booked = 'BOOKED',
  Completed = 'COMPLETED',
  Open = 'OPEN'
}

/** Owner-only My Tasks achievements. `worker` and `customer` are independent. */
export type MyTasksAchievements = {
  customer: CustomerTaskAchievements;
  worker: WorkerTaskAchievements;
};

/**
 * A booking: one per accepted quote. A reopened task (`reopenTask`) can have
 * more than one; `Task.orders` lists them newest first.
 *
 * Every order mutation is refused while the booking is frozen (BE-108):
 * `TASK_SUSPENDED` when its task is suspended, `COUNTERPARTY_SUSPENDED` when the
 * other party's account is suspended, `ACCOUNT_DISABLED` when the caller's is.
 * The 7-day auto-Done and the lapse of a cancellation request wait too, and
 * apply once nothing is suspended.
 */
export type Order = {
  agreedPrice: OrderAgreedPrice;
  /** @deprecated The auto-Done is retired (BE-155). Always null. */
  autoDoneAt?: Maybe<Scalars['DateTime']['output']>;
  bookedEnd?: Maybe<Scalars['DateTime']['output']>;
  /**
   * Exact booked start (the accepted or rescheduled slot). The invoice can be
   * sent from it.
   */
  bookedStart: Scalars['DateTime']['output'];
  /**
   * The viewer is the customer and may dispute the invoice now: one is sent
   * (paid or not), it is not disputed yet, and the order is not cancelled.
   */
  canDisputeInvoice: Scalars['Boolean']['output'];
  /**
   * The viewer is the worker and may mark the invoice paid now: one is sent and
   * not paid, and the order is ACTIVE.
   */
  canMarkInvoicePaid: Scalars['Boolean']['output'];
  /**
   * The viewer is the worker and may say they are on the way now
   * (`markOrderOnTheWay`): from 3 hours before the booked start until 12 hours
   * after it, while the order is ACTIVE with no request pending and no invoice
   * sent, once for each booked time. A frozen booking still refuses the mutation.
   */
  canMarkOnTheWay: Scalars['Boolean']['output'];
  /**
   * The viewer is the worker and may send an invoice now, or replace the one
   * sent: the booked start has passed, the order is ACTIVE (or a retired
   * CONFLICT) with no request pending, the invoice is not paid and has not been
   * sent 10 times. A frozen booking still refuses the mutation.
   */
  canSendInvoice: Scalars['Boolean']['output'];
  /** When the order reached COMPLETED or CANCELLED. */
  closedAt?: Maybe<Scalars['DateTime']['output']>;
  /** @deprecated Done and Failed are retired (BE-155). Always null. */
  counterpartyCloseAction?: Maybe<OrderCloseAction>;
  /**
   * Set when the other party's account is suspended (BE-108), for the order's
   * two parties only; null otherwise. The booking is frozen, not cancelled:
   * every order mutation throws `COUNTERPARTY_SUSPENDED` for the viewer until
   * ops lift the suspension, which restores it exactly as it was.
   */
  counterpartySuspension?: Maybe<OrderCounterpartySuspension>;
  createdAt: Scalars['DateTime']['output'];
  customerUserId: Scalars['ID']['output'];
  id: Scalars['ID']['output'];
  /**
   * The live invoice (BE-155), for the order's two parties. Null until the
   * worker sends one.
   */
  invoice?: Maybe<OrderInvoice>;
  /** @deprecated Done and Failed are retired (BE-155). Always null. */
  myCloseAction?: Maybe<OrderCloseAction>;
  /**
   * The worker is on the way now (BE-180), for the order's two parties. Null
   * until the worker says so, and again once it is over: an invoice is sent, the
   * booking ended or moved to a new time, an hour has passed since `dueAt`, or
   * three hours since `at` when they gave no time.
   */
  onTheWay?: Maybe<OrderOnTheWay>;
  /**
   * Until when either party may cancel on their own (`cancelOrder`): 24 hours
   * before the booked start (BE-125). Null when the booking cannot be cancelled
   * that way any more: it is over (COMPLETED, CANCELLED) or in a retired
   * CONFLICT. From 24 hours before the booked start, and after it, only
   * `requestOrderCancellation` (the other party agrees) is left. Apps show the
   * one-sided cancel while `now` is before this time.
   */
  oneSidedCancelUntil?: Maybe<Scalars['DateTime']['output']>;
  pendingRequest?: Maybe<OrderPendingRequest>;
  quoteId: Scalars['ID']['output'];
  rescheduleHistory: Array<OrderReschedule>;
  /** Review eligibility and the reviews this party is allowed to see. */
  reviewState: OrderReviewState;
  /**
   * When reviews opened for both parties (BE-155): the invoice was marked paid,
   * or the customer disputed it, whichever came first. Null until then.
   */
  reviewsOpenedAt?: Maybe<Scalars['DateTime']['output']>;
  snapshot: OrderSnapshot;
  status: OrderStatus;
  task: Task;
  taskId: Scalars['ID']['output'];
  workerUserId: Scalars['ID']['output'];
};

export type OrderAgreedPrice = {
  amount: Scalars['Float']['output'];
  currency: Currency;
};

export type OrderCloseAction = {
  at: Scalars['DateTime']['output'];
  /** Only set on the viewer's own action. */
  failedReason?: Maybe<OrderFailedReason>;
  kind: OrderCloseKind;
};

export enum OrderCloseKind {
  Done = 'DONE',
  Failed = 'FAILED'
}

/** The other party on a booking has a suspended account (BE-108). */
export type OrderCounterpartySuspension = {
  /**
   * True when the viewer may `reopenTask` to end this booking and take quotes
   * again: the customer, while the booking is live and the task is not itself
   * suspended. Always false for the worker, who only gets the notice.
   */
  canReopen: Scalars['Boolean']['output'];
  /** Their public display name, for "{name}'s account has been suspended". */
  name: Scalars['String']['output'];
  /**
   * Who is suspended: `WORKER` when the viewer is the customer, `CUSTOMER` when
   * the viewer is the worker.
   */
  role: OrderPartyRole;
};

/** Private to the party who chose it. */
export enum OrderFailedReason {
  NoShow = 'NO_SHOW',
  Other = 'OTHER',
  PaymentNotSettled = 'PAYMENT_NOT_SETTLED',
  WorkNotDone = 'WORK_NOT_DONE'
}

/**
 * The worker's invoice for a booking (BE-155): a payment request between the two
 * people. Slashie takes and holds no payment, and this is not a VAT invoice.
 * There is one live invoice per order; sending again replaces it until it is
 * paid.
 */
export type OrderInvoice = {
  /**
   * The total the worker asks for. Starts at the agreed price; the worker may
   * change it.
   */
  amount: Scalars['Float']['output'];
  currency: Currency;
  /** Set while the customer disputes this invoice. A replacement clears it. */
  dispute?: Maybe<OrderInvoiceDispute>;
  /** The worker's short note (500 characters). Null when they wrote none. */
  note?: Maybe<Scalars['String']['output']>;
  /** 1 for the first invoice sent on this order, 2 for its replacement, and so on. */
  number: Scalars['Int']['output'];
  /** When the worker marked it paid. Final. The order is COMPLETED from then. */
  paidAt?: Maybe<Scalars['DateTime']['output']>;
  /**
   * How the worker wants to be paid: one or more, in the fixed order Cash, Bank
   * transfer, Pay by card. No bank details are stored; the worker shares those
   * in chat or in `note`.
   */
  paymentMethods: Array<TaskPaymentMethod>;
  sentAt: Scalars['DateTime']['output'];
};

/**
 * The customer disagrees with the invoice (BE-155). Slashie does not step in: it
 * is a mark both parties see, with the customer's reason.
 */
export type OrderInvoiceDispute = {
  at: Scalars['DateTime']['output'];
  reason: Scalars['String']['output'];
};

export type OrderLocationSnapshot = {
  address?: Maybe<Scalars['String']['output']>;
  lat?: Maybe<Scalars['Float']['output']>;
  lng?: Maybe<Scalars['Float']['output']>;
  name?: Maybe<Scalars['String']['output']>;
};

/**
 * The worker said they are on the way to the job (BE-180). No location is read
 * or stored: only when they said it and how far away they said they were.
 */
export type OrderOnTheWay = {
  /** When the worker said it. */
  at: Scalars['DateTime']['output'];
  /**
   * About when they are due: `at` plus `minutes`, to the nearest five minutes.
   * Null without `minutes`.
   */
  dueAt?: Maybe<Scalars['DateTime']['output']>;
  /**
   * About how far away they were then: 10, 20 or 30. Null for "longer, or not
   * sure".
   */
  minutes?: Maybe<Scalars['Int']['output']>;
};

export enum OrderPartyRole {
  Customer = 'CUSTOMER',
  Worker = 'WORKER'
}

export type OrderPendingRequest = {
  kind: OrderRequestKind;
  /** Reschedule requests only: the 1-2 proposed slots. Empty for cancellations. */
  proposedSlots: Array<TimeSlot>;
  requestedAt: Scalars['DateTime']['output'];
  requestedByUserId: Scalars['ID']['output'];
};

/** C2C job summary PDF for a completed order. Not a Slashie tax invoice. */
export type OrderReceipt = {
  contentType: Scalars['String']['output'];
  /** The disclaimer printed on the PDF. */
  disclaimer: Scalars['String']['output'];
  filename: Scalars['String']['output'];
  /** PDF bytes, base64-encoded. */
  pdfBase64: Scalars['String']['output'];
};

export enum OrderRequestKind {
  Cancel = 'CANCEL',
  Reschedule = 'RESCHEDULE'
}

/** A confirmed reschedule: the booked window before and after. */
export type OrderReschedule = {
  confirmedAt: Scalars['DateTime']['output'];
  end?: Maybe<Scalars['DateTime']['output']>;
  previousEnd?: Maybe<Scalars['DateTime']['output']>;
  previousStart: Scalars['DateTime']['output'];
  requestedByUserId: Scalars['ID']['output'];
  start: Scalars['DateTime']['output'];
};

/** What the signed-in party can see and do for reviews on one order. */
export type OrderReviewState = {
  /**
   * True when this party is on a COMPLETED order and has not used their one
   * review. False while the booking is frozen by a suspension (BE-108).
   */
  canSubmit: Scalars['Boolean']['output'];
  /** The other party's review, or null while it is locked, missing, or hidden. */
  counterpartReview?: Maybe<Review>;
  /**
   * `closedAt` plus 14 days. After this instant the other party's review is
   * visible even if only one party has submitted. Null when the order has no
   * `closedAt`.
   */
  counterpartUnlocksAt?: Maybe<Scalars['DateTime']['output']>;
  /** True when `counterpartReview` is populated. */
  counterpartVisible: Scalars['Boolean']['output'];
  /**
   * True once the viewer has submitted their review (a later soft-hide still counts).
   * Clients should hide the receipt call-to-action until this is true. The receipt
   * API itself authorizes any party on the completed order.
   */
  viewerHasSubmittedReview: Scalars['Boolean']['output'];
  /** The viewer's review, including after they soft-hide it. Null before submit. */
  viewerReview?: Maybe<Review>;
};

export type OrderSnapshot = {
  budgetAmount?: Maybe<Scalars['Float']['output']>;
  categories: Array<Scalars['String']['output']>;
  contactMethod?: Maybe<Scalars['String']['output']>;
  datetime?: Maybe<TaskDateTime>;
  description: Scalars['String']['output'];
  location: OrderLocationSnapshot;
  /**
   * The first of Cash and Bank transfer among them; null for card only.
   * @deprecated Use `paymentMethods` (BE-148).
   */
  paymentMethod?: Maybe<TaskPaymentMethod>;
  /**
   * Every payment method the task accepted when the quote was accepted
   * (BE-148). An order from before it answers its one method, or none.
   */
  paymentMethods: Array<TaskPaymentMethod>;
  quoteMessage?: Maybe<Scalars['String']['output']>;
  title: Scalars['String']['output'];
};

/**
 * Order lifecycle (BE-66 / BE-125 / BE-155). Until 24 hours before the booked start either
 * party may cancel on their own (`cancelOrder`, final). Before the booked start either
 * party may request a reschedule or a cancellation, which the other party confirms or
 * declines; the other party may also answer a reschedule with new times of their own,
 * which replace it. A request made before the booked start that nobody answers lapses
 * at it.
 *
 * From the booked start (BE-155) the worker sends an invoice (`sendOrderInvoice`) and
 * marks it paid (`markOrderInvoicePaid`): a paid invoice is the only thing that makes
 * an order COMPLETED. The customer may dispute the invoice (`disputeOrderInvoice`),
 * which changes no status. A job that did not happen is cancelled by request
 * (`requestOrderCancellation`), which either party may make after the booked start too.
 * Done, Failed and the 7-day auto-Done are retired.
 */
export enum OrderStatus {
  Active = 'ACTIVE',
  Cancelled = 'CANCELLED',
  /**
   * A cancellation request (made before the booked start) is waiting for the other party.
   * It lapses back to ACTIVE when the booked start passes.
   */
  CancelRequested = 'CANCEL_REQUESTED',
  Completed = 'COMPLETED',
  /**
   * Retired (BE-155): one party had marked Done and the other Failed. No order
   * enters it any more. One still in it takes an invoice like an ACTIVE order,
   * and is ACTIVE once it has one; it can also be cancelled by request.
   */
  Conflict = 'CONFLICT',
  /**
   * A reschedule request is waiting for the other party. It lapses back to ACTIVE
   * (the booking keeps its time) when the booked start passes.
   */
  Rescheduling = 'RESCHEDULING'
}

export type PaginationInfo = {
  hasNextPage: Scalars['Boolean']['output'];
  hasPreviousPage: Scalars['Boolean']['output'];
  page: Scalars['Int']['output'];
  pageSize: Scalars['Int']['output'];
  totalItems: Scalars['Int']['output'];
  totalPages: Scalars['Int']['output'];
};

export type PaginationInput = {
  page?: InputMaybe<Scalars['Int']['input']>;
  pageSize?: InputMaybe<Scalars['Int']['input']>;
};

export type PortalSessionPayload = {
  url: Scalars['String']['output'];
};

export type Price = {
  amount: Scalars['Float']['output'];
  currency: Currency;
};

export type PriceInput = {
  amount: Scalars['Float']['input'];
  currency: Currency;
};

/** Public Slashie Pro catalog for the /pricing page (Stripe-backed). */
export type Pricing = {
  /** Free-tier monthly allowance: distinct tasks a worker may newly quote, without a subscription. */
  freeQuotesPerMonth: Scalars['Int']['output'];
  /** Amount in minor currency units (e.g. 1999 = £19.99). */
  priceAmount: Scalars['Int']['output'];
  priceCurrency: Scalars['String']['output'];
  priceInterval: Scalars['String']['output'];
  /** Charges every this many intervals. 3 with `priceInterval` month is every 3 months. */
  priceIntervalCount: Scalars['Int']['output'];
  /**
   * The paid plan's name, "Slashie Pro". Set by the API, not read from Stripe, so
   * renaming the Stripe product never changes what the apps show (BE-131).
   */
  productName: Scalars['String']['output'];
  /** Stripe Price id for future Checkout integration. */
  stripePriceId: Scalars['String']['output'];
  /** Stripe Product id for future Checkout integration. */
  stripeProductId?: Maybe<Scalars['String']['output']>;
  /**
   * Free-trial length in days: the Slashie Pro Price's own `trial_period_days` in
   * Stripe, 0 when it has none (BE-144; 60 now). Checkout gives a first
   * subscription exactly this.
   */
  trialDays?: Maybe<Scalars['Int']['output']>;
};

export type Profile = {
  avatarUrl?: Maybe<Scalars['String']['output']>;
  contactNumber?: Maybe<Scalars['String']['output']>;
  /** Date of birth. Owner-only (private): returned as null for non-owner viewers. */
  dateOfBirth?: Maybe<Scalars['DateTime']['output']>;
  defaultPreferredContactMethod?: Maybe<TaskContactMethod>;
  /** Whether the owner's email is verified. Owner-only: false for other viewers. */
  emailVerified: Scalars['Boolean']['output'];
  /** Canonical display name for the user. */
  name?: Maybe<Scalars['String']['output']>;
  /** Whether the owner's phone number is verified. Owner-only: false for other viewers. */
  phoneVerified: Scalars['Boolean']['output'];
};

/**
 * What a promo code gives this worker (BE-140). With a free trial
 * (`startsAfterTrial`), the discount is added as the trial ends, so its months
 * are paid months.
 */
export type PromoCodeCheck = {
  /** Amount off in minor units (pence); null for a percent off. */
  amountOff?: Maybe<Scalars['Int']['output']>;
  /** The code as typed, trimmed. */
  code: Scalars['String']['output'];
  /** The amount off's currency (ISO, lower case). */
  currency?: Maybe<Scalars['String']['output']>;
  duration?: Maybe<PromoCodeDuration>;
  durationInMonths?: Maybe<Scalars['Int']['output']>;
  /** Percent off, e.g. 50; null for an amount off. */
  percentOff?: Maybe<Scalars['Float']['output']>;
  /** Why it can't be used; null when valid. */
  problem?: Maybe<PromoCodeProblem>;
  /** The worker's Checkout would start a free trial, so the discount starts after it. */
  startsAfterTrial: Scalars['Boolean']['output'];
  valid: Scalars['Boolean']['output'];
};

/** How long a promo code's discount lasts (BE-140). */
export enum PromoCodeDuration {
  Forever = 'FOREVER',
  /** The first paid invoice only. */
  Once = 'ONCE',
  /** `durationInMonths` months of paid invoices. */
  Repeating = 'REPEATING'
}

/** Why a promo code can't be used (BE-140). Clients word these. */
export enum PromoCodeProblem {
  /** The code has passed its end date. */
  Expired = 'EXPIRED',
  /** A first-time-only code can't be used with a free trial. */
  FirstTimeOnly = 'FIRST_TIME_ONLY',
  /** The code is for another plan, currency or a larger amount. */
  NotForThisPlan = 'NOT_FOR_THIS_PLAN',
  /** No such active code. */
  NotFound = 'NOT_FOUND',
  /** The code has been used as many times as it may be. */
  UsedUp = 'USED_UP'
}

/**
 * Public profile for `/profile/[userId]`.
 *
 * Anonymous access is allowed. Null when the id is invalid or missing, the
 * account is disabled (suspended or banned — stored as `disabled`), deleted,
 * or `settings.isProfilePrivate` is true and the viewer is not the owner.
 * That null does not say which case it was. The owner of a private profile
 * gets this preview (`isHidden` is true), including Your activity.
 *
 * `taskAchievements` and `workHistory` are null unless the authenticated
 * viewer is this user. Strangers do not receive agreed totals, streaks,
 * quote allowance, or the day-level history list.
 *
 * Never includes email, phone, street address, or Stripe ids.
 */
export type PublicProfile = {
  /** Completed bookings this account posted. Same count as `User.hostedCompletedCount`. */
  hostedCompletedCount: Scalars['Int']['output'];
  /**
   * Stable user id (`users._id`). Same id as `/user/[id]`, `Query.user(id:)`,
   * and `me.id`.
   */
  id: Scalars['ID']['output'];
  /**
   * True when this profile is private. Only the owner receives the profile in
   * that case, so a stranger never sees this flag.
   */
  isHidden: Scalars['Boolean']['output'];
  /** True when the JWT subject is this user. Computed on the server. */
  isSelf: Scalars['Boolean']['output'];
  /** When the account was created. */
  memberSince: Scalars['DateTime']['output'];
  /** Count of publicly discoverable `OPEN` tasks, honoring `excludeTaskId`. */
  openTaskCount: Scalars['Int']['output'];
  /**
   * Tasks this user posted that are publicly discoverable: status `OPEN` and
   * not suspended. Newest first. Same redaction and limits as `PublicUser.openTasks`.
   */
  openTasks: Array<Task>;
  profile: PublicUserProfile;
  /**
   * Unlocked reviews about this user. `average` stays null until `count` is
   * at least 3.
   */
  ratingSummary: WorkerRatingSummary;
  /** Pass to `createReport`. `targetType` is `USER` and `targetId` is `id`. */
  reportTarget: PublicProfileReportTarget;
  /**
   * Unlocked reviews about this user, as worker or customer. Hidden and
   * still-locked rows are omitted. Same mutual-unlock rule as worker reviews:
   * both parties have a review row, or 14 days have passed since completion.
   * Newest first.
   */
  reviews: Array<Review>;
  /**
   * Same payload as `me.taskAchievements`, including agreed totals, streaks,
   * and quote allowance. Null for every other viewer.
   */
  taskAchievements?: Maybe<MyTasksAchievements>;
  /** `WORKER` when `worker` is present. Otherwise `CUSTOMER`. */
  userType: PublicProfileUserType;
  /**
   * Completed orders only (canceled and any non-completed status, including a
   * future disputed status, are excluded). Newest first, capped at 200.
   * A self-hired order (same account on both sides) appears once, as `WORKER`.
   *
   * Null for every viewer who is not this user. Omit `search` to feed a
   * calendar; pass `search` for a case-insensitive match on title, any category,
   * and area label. Agreed amounts are not on these rows.
   */
  workHistory?: Maybe<Array<PublicProfileWorkHistoryItem>>;
  /**
   * Present when a directory-visible worker profile exists. Null for customers
   * and for workers who have not finished setup.
   */
  worker?: Maybe<PublicProfileWorker>;
};


/**
 * Public profile for `/profile/[userId]`.
 *
 * Anonymous access is allowed. Null when the id is invalid or missing, the
 * account is disabled (suspended or banned — stored as `disabled`), deleted,
 * or `settings.isProfilePrivate` is true and the viewer is not the owner.
 * That null does not say which case it was. The owner of a private profile
 * gets this preview (`isHidden` is true), including Your activity.
 *
 * `taskAchievements` and `workHistory` are null unless the authenticated
 * viewer is this user. Strangers do not receive agreed totals, streaks,
 * quote allowance, or the day-level history list.
 *
 * Never includes email, phone, street address, or Stripe ids.
 */
export type PublicProfileOpenTaskCountArgs = {
  excludeTaskId?: InputMaybe<Scalars['ID']['input']>;
};


/**
 * Public profile for `/profile/[userId]`.
 *
 * Anonymous access is allowed. Null when the id is invalid or missing, the
 * account is disabled (suspended or banned — stored as `disabled`), deleted,
 * or `settings.isProfilePrivate` is true and the viewer is not the owner.
 * That null does not say which case it was. The owner of a private profile
 * gets this preview (`isHidden` is true), including Your activity.
 *
 * `taskAchievements` and `workHistory` are null unless the authenticated
 * viewer is this user. Strangers do not receive agreed totals, streaks,
 * quote allowance, or the day-level history list.
 *
 * Never includes email, phone, street address, or Stripe ids.
 */
export type PublicProfileOpenTasksArgs = {
  excludeTaskId?: InputMaybe<Scalars['ID']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
};


/**
 * Public profile for `/profile/[userId]`.
 *
 * Anonymous access is allowed. Null when the id is invalid or missing, the
 * account is disabled (suspended or banned — stored as `disabled`), deleted,
 * or `settings.isProfilePrivate` is true and the viewer is not the owner.
 * That null does not say which case it was. The owner of a private profile
 * gets this preview (`isHidden` is true), including Your activity.
 *
 * `taskAchievements` and `workHistory` are null unless the authenticated
 * viewer is this user. Strangers do not receive agreed totals, streaks,
 * quote allowance, or the day-level history list.
 *
 * Never includes email, phone, street address, or Stripe ids.
 */
export type PublicProfileWorkHistoryArgs = {
  search?: InputMaybe<Scalars['String']['input']>;
};

/**
 * Identity for `createReport` from `/profile/[userId]`.
 * Always `USER` and the profile user id — not the worker document id.
 */
export type PublicProfileReportTarget = {
  targetId: Scalars['ID']['output'];
  targetType: ReportTargetType;
};

export enum PublicProfileUserType {
  /** No directory-visible worker profile. The account can still host tasks. */
  Customer = 'CUSTOMER',
  /** A directory-visible worker profile exists (setup complete). */
  Worker = 'WORKER'
}

/**
 * One completed order for the owner's calendar and searchable history.
 * No agreed amount. Area is borough/city, not a street.
 */
export type PublicProfileWorkHistoryItem = {
  /** Borough/city area. A leading street segment is dropped. */
  areaLabel?: Maybe<Scalars['String']['output']>;
  categories: Array<Scalars['String']['output']>;
  completedAt: Scalars['DateTime']['output'];
  orderId: Scalars['ID']['output'];
  role: PublicProfileWorkRole;
  taskId: Scalars['ID']['output'];
  title: Scalars['String']['output'];
};

/** Which side of a completed order this account was on. */
export enum PublicProfileWorkRole {
  /** This account hosted the task. */
  Customer = 'CUSTOMER',
  /** This account did the work. */
  Worker = 'WORKER'
}

/**
 * Directory-visible worker section on a public profile.
 *
 * About, skills, an approximate service area, and completed-job rows.
 * No street address, coordinates, membership, or agreed amounts.
 */
export type PublicProfileWorker = {
  /** About text (worker bio). */
  bio?: Maybe<Scalars['String']['output']>;
  /**
   * Completed platform jobs, newest first. No prices. `first` limits the page
   * (at most 100). Omit it to return every row.
   */
  completedJobs: Array<WorkerCompletedJob>;
  /** Completed platform jobs, including rows past `first`. */
  completedJobsCount: Scalars['Int']['output'];
  /** Trust flag only. The email address is not on this type. */
  emailVerified: Scalars['Boolean']['output'];
  /**
   * Whether the worker has Slashie Pro now, for the badge on their profile
   * (BE-137). Anyone can read it. Same rule as `title` and `worker.hasPro`, from
   * what is stored (never asks Stripe).
   */
  hasPro: Scalars['Boolean']['output'];
  /** Worker document id. Not the profile URL — use `PublicProfile.id`. */
  id: Scalars['ID']['output'];
  /** The public tick: the same as `worker.isVerified` (BE-163). */
  isVerified: Scalars['Boolean']['output'];
  /** Trust flag only. The phone number is not on this type. */
  phoneVerified: Scalars['Boolean']['output'];
  /**
   * Photos of the worker's work on our own storage. Links to other hosts are
   * never listed here, for any viewer (BE-120).
   */
  portfolioUrls: Array<Scalars['String']['output']>;
  primaryCategory?: Maybe<WorkerPrimaryCategory>;
  qualifications: Array<Scalars['String']['output']>;
  /** Quotes sent, withdrawn quotes excluded. Not the monthly allowance. */
  quotesSentCount: Scalars['Int']['output'];
  /**
   * Approximate service area, e.g. "Camden & Islington (~5 miles)".
   * Same label as `worker.serviceAreaLabel`. Never a street address or lat/lng.
   */
  serviceAreaLabel?: Maybe<Scalars['String']['output']>;
  skills: Array<Scalars['String']['output']>;
  tagline?: Maybe<Scalars['String']['output']>;
  /**
   * The title the worker picked (BE-130), shown in place of "Worker" under
   * their name. Same rule as `worker.title`: null unless they have Slashie
   * Pro now; then show "Worker".
   */
  title?: Maybe<WorkerPrimaryCategory>;
  /**
   * Save / review / contact state. Null when the viewer is anonymous;
   * clients treat that as sign-in required (same as `worker.viewer`).
   */
  viewer?: Maybe<WorkerProfileViewer>;
  yearsExperience?: Maybe<Scalars['Int']['output']>;
};


/**
 * Directory-visible worker section on a public profile.
 *
 * About, skills, an approximate service area, and completed-job rows.
 * No street address, coordinates, membership, or agreed amounts.
 */
export type PublicProfileWorkerCompletedJobsArgs = {
  first?: InputMaybe<Scalars['Int']['input']>;
};

/**
 * Public user profile for a marketplace peek (task poster or any other account).
 *
 * Always this shell, including when the viewer is the subject or an admin.
 * Use `me` for the authenticated account (email, phone, settings, orders,
 * messages, quoted tasks).
 *
 * Anonymous access is allowed. Null when the id is invalid or missing, the
 * account is disabled, or `settings.isProfilePrivate` is true.
 */
export type PublicUser = {
  /** When the account was created. */
  createdAt: Scalars['DateTime']['output'];
  /**
   * True once the account has been deleted (anonymised on day 30). The profile
   * then shows as "Deleted user" with no avatar: don't link to it. False while a
   * deletion is only scheduled.
   */
  deleted: Scalars['Boolean']['output'];
  id: Scalars['ID']['output'];
  /** When the account was created. Same instant as `createdAt`. */
  memberSince: Scalars['DateTime']['output'];
  /**
   * Count of publicly discoverable `OPEN` tasks, honoring `excludeTaskId`
   * the same way `openTasks` does.
   */
  openTaskCount: Scalars['Int']['output'];
  /**
   * Tasks this user posted that are publicly discoverable: status `OPEN` and
   * not suspended. Newest first. Visitor-safe task fields (same redaction as
   * `Query.tasks` / public `task(id)`).
   *
   * `first` defaults to 10 and is capped at 20. Values below 1 are treated as 1.
   * `excludeTaskId` omits one task (for "other open tasks" on task detail).
   * An invalid `excludeTaskId` is ignored.
   */
  openTasks: Array<Task>;
  profile: PublicUserProfile;
  /**
   * Linked worker profile when one exists and is visible in the directory
   * (setup complete). Null for drafts.
   */
  worker?: Maybe<PublicUserWorker>;
};


/**
 * Public user profile for a marketplace peek (task poster or any other account).
 *
 * Always this shell, including when the viewer is the subject or an admin.
 * Use `me` for the authenticated account (email, phone, settings, orders,
 * messages, quoted tasks).
 *
 * Anonymous access is allowed. Null when the id is invalid or missing, the
 * account is disabled, or `settings.isProfilePrivate` is true.
 */
export type PublicUserOpenTaskCountArgs = {
  excludeTaskId?: InputMaybe<Scalars['ID']['input']>;
};


/**
 * Public user profile for a marketplace peek (task poster or any other account).
 *
 * Always this shell, including when the viewer is the subject or an admin.
 * Use `me` for the authenticated account (email, phone, settings, orders,
 * messages, quoted tasks).
 *
 * Anonymous access is allowed. Null when the id is invalid or missing, the
 * account is disabled, or `settings.isProfilePrivate` is true.
 */
export type PublicUserOpenTasksArgs = {
  excludeTaskId?: InputMaybe<Scalars['ID']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
};

/**
 * Display name and avatar for a public profile peek.
 * Contact number, date of birth, and verification flags are not on this type.
 */
export type PublicUserProfile = {
  /** Public avatar URL. Null when the account has no avatar. */
  avatarUrl?: Maybe<Scalars['String']['output']>;
  /** Canonical display name. Null when the account has no name set. */
  name?: Maybe<Scalars['String']['output']>;
};

/**
 * Directory-visible worker profile linked from a public user.
 * Load trust stats and completed jobs with `worker(id:)`.
 */
export type PublicUserWorker = {
  id: Scalars['ID']['output'];
};

/**
 * Push provider for a registered device token.
 * Expo tokens are preferred for Slashie mobile; APNs/FCM reserved for later.
 */
export enum PushPlatform {
  Apns = 'APNS',
  Expo = 'EXPO',
  Fcm = 'FCM'
}

export type Query = {
  /**
   * The AI key this request was made with (BE-165). The admin MCP calls it to
   * check a key before it runs a tool. A missing, wrong or revoked key gets
   * `UNAUTHENTICATED`; a key whose maker is no longer an active admin gets
   * `NOT_ADMIN`; an admin sign-in instead of a key gets `AI_KEY_REQUIRED`.
   */
  adminAiKeyCheck: AdminAiKey;
  /**
   * Every AI key, newest first, revoked ones included (BE-165). Signed-in
   * admins only: a request made with an AI key gets `AI_KEY_CANNOT_MANAGE_KEYS`.
   */
  adminAiKeys: Array<AdminAiKey>;
  /**
   * What `adminDeleteForGood` would remove for these accounts and tasks
   * (BE-171). Changes nothing. Errors: `DELETE_NOTHING_SELECTED`,
   * `DELETE_TOO_MANY` (over 50 accounts or 200 tasks asked for),
   * `USER_NOT_FOUND`, `TASK_NOT_FOUND`, `DELETE_STAFF_REFUSED`.
   */
  adminDeletePlan: AdminDeletePlan;
  /** Templated draft reply quoting this feedback. Does not send email. */
  adminFeedbackDraftReply: AdminFeedbackDraftReply;
  /** Point-in-time product-feedback counts. Distinct from trust reports. */
  adminFeedbackSummary: AdminFeedbackSummary;
  /**
   * Ops product-feedback inbox. Newest first. Omit `status` / `category` to
   * include every value. `first` defaults to 50 (clamped 1–100). `after` is
   * the previous page's last feedback id. `search` matches message, name, or
   * email. `email` is a case-insensitive contains match on the stored address.
   * `id` (BE-184) returns only that message. Not an id: `FEEDBACK_INVALID_ID`.
   */
  adminFeedbacks: FeedbackPage;
  /** The issue board, read from GitHub. Read only. Errors: as `adminProgress`. */
  adminIssueBoard: AdminIssueBoard;
  /**
   * The AI providers' keys for the agent in the admin panel, newest first
   * (BE-174). Signed-in admins only: a request made with an AI key gets
   * `AI_KEY_CANNOT_MANAGE_KEYS`, here and on every `…LlmKey` mutation.
   */
  adminLlmKeys: Array<AdminLlmKey>;
  /**
   * Mongo-authoritative ops summary for the admin dashboard. Requires `@admin`.
   * Provide `range`, or both `dateFrom` and `dateTo` (half-open, UTC). When both
   * custom dates are set they override the preset window; `range` is still
   * returned on the payload for the client toggle.
   */
  adminOpsSummary: AdminOpsSummary;
  /** What one person did, by user id and, when given, by email address. */
  adminPersonAnalytics: AdminAnalytics;
  /**
   * The progress pages of the wiki (`06-Progress/`), read from GitHub. Errors:
   * `GITHUB_NOT_CONFIGURED`, `GITHUB_ACCESS_REFUSED` (the token is wrong, has run
   * out or may not read the repository), `GITHUB_UNAVAILABLE`.
   */
  adminProgress: AdminProgress;
  /**
   * Ops trust-report inbox. Newest first. Omit `status` to include every
   * status (OPEN, REVIEWED, ACTIONED, DISMISSED). Filter `targetType: TASK`
   * for reported tasks. `first` defaults to 50 (clamped 1–100). `after` is
   * the previous page's last report id. Does not require ADMIN_EMAILS.
   * `reporter` matches reporter email, profile name, or user id.
   * `about` (BE-174) is a user id: only reports about that person, which means
   * their account, their worker profile, and the tasks they posted and reviews
   * and messages they wrote. Not an id: `USER_NOT_FOUND`.
   * `id` (BE-184) returns only that report. Not an id: `REPORT_INVALID_TARGET`.
   */
  adminReports: ReportPage;
  /**
   * One review by its id, hidden or not (BE-184). Ops only. Throws
   * REVIEW_NOT_FOUND.
   */
  adminReview: AdminReview;
  /**
   * Reviews flagged for burst posting, identical comments, or review-then-delete.
   * Newest first. Ops only.
   */
  adminReviewSignals: AdminReviewSignalPage;
  /**
   * Full ops dossier for one task: owner-shaped task, poster, linked workers,
   * quotes, orders, and activity (flashes + timeline). Throws TASK_NOT_FOUND.
   */
  adminTask: AdminTaskDossier;
  adminTaskAnalytics: AdminAnalytics;
  /**
   * Ops task search. Requires `@admin` (auth + @slashie.app + active Admin row).
   * Newest first. Empty or omitted `filter.search` returns the newest tasks.
   * `first` defaults to 50 (clamped 1–100). `after` is the previous page's last
   * task id. Returns owner-shaped Task parents so location/address are visible.
   * `filter.bbox` pages tasks in the visible map area.
   */
  adminTasks: TaskPage;
  /**
   * Primary ops people search (customers and workers). Matches email, profile
   * name, user id, or linked worker legal name/tagline/bio/id. Nested `worker`
   * is present when a profile exists so the UI can show "is worker" without a
   * second query. Empty or omitted search returns the newest users. `first`
   * defaults to 50 (clamped 1–100). `after` is the previous page's last user id.
   * `disabled` / `isWorker` / date bounds are optional composed filters.
   * `rightToWorkWaiting: true` (BE-164) returns only workers waiting for an
   * admin to check their right to work (a share code, or a manual passport check
   * (BE-174); a first check or a renewal), longest wait first instead of newest
   * first; it composes with the other filters. `pendingMethod` on their
   * `worker.verification.rightToWork` says which. False or omitted does nothing.
   */
  adminUsers: UserPage;
  /** What people do on the website and in the app, from PostHog. */
  adminWebsiteStats: AdminWebsiteStats;
  /**
   * The weekly AI analysis of the progress pages. Reading it starts a new one
   * when it is due and none is being written, so ask again while the state is
   * `WRITING`.
   */
  adminWeeklyAnalysis: AdminWeeklyAnalysis;
  /**
   * One file of `adminWikiTree`, by its exact path. Errors: as `adminProgress`,
   * and `WIKI_FILE_NOT_FOUND`.
   */
  adminWikiFile: AdminWikiFile;
  /**
   * Files that hold every word of `query` in their path or text, best first.
   * `first` is at most 50. Errors: as `adminProgress`, and
   * `WIKI_SEARCH_TOO_SHORT` (under 2 characters).
   */
  adminWikiSearch: Array<AdminWikiMatch>;
  /** The files of a notes repository. Errors: as `adminProgress`. */
  adminWikiTree: AdminWikiTree;
  /** Whether Ask AI is switched on here. False: do not show it to anyone. */
  askAiEnabled: Scalars['Boolean']['output'];
  /**
   * Check a promo code for the signed-in account before Checkout (BE-140).
   * Slashie Pro belongs to the account (BE-145), so no worker profile is needed
   * to check. At most 10 checks (here and in Checkout) per 15 minutes
   * (`PROMO_CODE_RATE_LIMITED`).
   */
  checkPromoCode: PromoCodeCheck;
  health: Scalars['String']['output'];
  me: User;
  /**
   * Load an order by id (authenticated party only) or by task id (viewer's booking on that task).
   * Pass exactly one of `id` or `taskId`. Prefer `task(id) { orders }` on task detail.
   */
  order?: Maybe<Order>;
  /**
   * C2C job-summary PDF for a completed order. Caller must be a party.
   * This is not a Slashie tax invoice. Clients should still wait until
   * `viewerHasSubmittedReview` before showing the download action.
   */
  orderReceipt: OrderReceipt;
  /** Review state for one order. Caller must be a party on the order. */
  orderReviews: OrderReviewState;
  /**
   * Most-used categories on open tasks that are not suspended, most used first: suggestions
   * for the create-task category input. Grouped ignoring case; each shows its
   * most common spelling. `first` defaults to 12, capped at 50. Anonymous OK.
   */
  popularTaskCategories: Array<Scalars['String']['output']>;
  /** Public worker subscription pricing (Slashie Pro). No auth required. */
  pricing: Pricing;
  /**
   * Public profile by user id for `/profile/[userId]`. Anonymous OK.
   *
   * Null when the user does not exist, the id is invalid, the account is
   * disabled or deleted, or the profile is private and the viewer is not the
   * owner. The owner of a private profile gets the preview, with `isHidden`.
   * See `PublicProfile`.
   */
  publicProfile?: Maybe<PublicProfile>;
  /**
   * Env-allowlist report inbox (BE-40). Requires ADMIN_USER_IDS or
   * ADMIN_EMAILS. Newest first. Prefer `adminReports` (`@admin`) for the
   * private admin panel. Not visible to reporters or the public.
   */
  reports: ReportPage;
  /**
   * Single task detail entry point. Field visibility depends on viewer role (poster, participant, public).
   * A booked or completed task opens for anyone, guests included, read-only
   * with the public fields (`Task.bookingStatus` says which). A cancelled or
   * suspended task (`Task.suspension`), and a task whose booking was cancelled
   * until the owner reopens it, is only for its owner and parties (workers
   * with a quote, any status, or a booking on it), so their threads and the
   * `TASK_CANCELLED` and `TASK_REOPENED` flashes open it. Everyone else gets
   * `NOT_FOUND`.
   */
  task?: Maybe<Task>;
  /**
   * Find worker (BE-149), a Slashie Pro feature of the poster's account: the
   * workers the owner can ask to quote on their OPEN task, best match first
   * and at most 50.
   *
   * Only workers who fit the task: its location is inside the area they cover,
   * and their trade or one of their skills names at least one of its
   * categories. Only workers who can be asked (`askWorkerToQuote`): a public
   * profile on an active account that accepts invitations, no block either
   * way, no live quote on the task. A worker already asked stays in the list
   * with `alreadyAsked`. Sorted by how many categories they fit (a trade counts
   * more than a skill), then the nearest, then by name.
   *
   * Errors: `TASK_NOT_FOUND`, `FORBIDDEN` (not the owner), `TASK_NOT_OPEN`,
   * `TASK_SUSPENDED`, `PRO_REQUIRED` (the account has no Slashie Pro).
   */
  taskWorkerMatches: Array<TaskWorkerMatch>;
  /**
   * Open tasks for discovery (map and search), never suspended ones. Center
   * defaults to London. No radius limit unless `filter.radiusMiles` is passed.
   * Nearest first by default.
   * `filter.status`, `filter.ownerUserId`, and `filter.hubSection` are ignored (always OPEN-only).
   * `Task.location` is discovery-style on map browse.
   * `DISTANCE` sort requires `filter.lat` and `filter.lng`.
   *
   * Paging: `first` tasks per page (default and max 100). For the next page, pass the
   * last returned task's `id` as `after` with the same filter and sort. A full page
   * means there may be more; fewer than `first` means the end. If that task has since
   * closed, the next page still starts where it would have sorted. Unknown id:
   * `INVALID_CURSOR`.
   */
  tasks: Array<Task>;
  /**
   * One thread the viewer participates in. Null when it does not exist or the
   * viewer is not a participant.
   */
  thread?: Maybe<Thread>;
  /**
   * Items in a thread that are visible to the viewer, newest first. Pass the
   * oldest returned item's `id` as `before` for older items. `first` defaults to
   * 50 (max 100). Not a participant: `FORBIDDEN`.
   */
  threadItems: Array<ThreadItem>;
  /**
   * Public user profile by id. Anonymous OK.
   *
   * Always returns `PublicUser` — never email, phone, settings, orders,
   * messages, or quoted tasks, even when the viewer is that user.
   * Use `me` for the signed-in account.
   *
   * Null when the user does not exist, the id is invalid, the account is
   * disabled or waiting for deletion, or the profile is private
   * (`settings.isProfilePrivate`). A deleted account returns a shell named
   * "Deleted user" with no avatar, worker profile or open tasks, and
   * `deleted: true`, so references (reviews, orders) keep working without a
   * profile link; `publicProfile` stays null for it.
   */
  user?: Maybe<PublicUser>;
  /**
   * URL-safe base64 VAPID public key for `PushManager.subscribe`.
   * Null when the server has no VAPID keys configured.
   * The key is public; registering a subscription still requires auth.
   */
  webPushVapidPublicKey?: Maybe<Scalars['String']['output']>;
  /**
   * Public worker profile by worker id. Null when not found, or when the profile
   * is a draft (setup incomplete) and the viewer is not the worker themself.
   */
  worker?: Maybe<Worker>;
  /**
   * How worker verification is set up on this server (BE-158). Public, so
   * worker setup knows which steps to show before a worker record exists.
   */
  workerVerificationSettings: WorkerVerificationSettings;
  /**
   * Discover registered workers for the /workers directory. Supports text search, verification,
   * and optional geo radius. Nested `user` uses the public shell unless the JWT subject is that worker.
   */
  workers: Array<Worker>;
};


export type QueryAdminDeletePlanArgs = {
  input: AdminDeleteInput;
};


export type QueryAdminFeedbackDraftReplyArgs = {
  id: Scalars['ID']['input'];
};


export type QueryAdminFeedbacksArgs = {
  after?: InputMaybe<Scalars['String']['input']>;
  category?: InputMaybe<FeedbackCategory>;
  createdAfter?: InputMaybe<Scalars['DateTime']['input']>;
  createdBefore?: InputMaybe<Scalars['DateTime']['input']>;
  email?: InputMaybe<Scalars['String']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
  id?: InputMaybe<Scalars['ID']['input']>;
  rating?: InputMaybe<Scalars['Int']['input']>;
  search?: InputMaybe<Scalars['String']['input']>;
  status?: InputMaybe<FeedbackStatus>;
};


export type QueryAdminOpsSummaryArgs = {
  dateFrom?: InputMaybe<Scalars['DateTime']['input']>;
  dateTo?: InputMaybe<Scalars['DateTime']['input']>;
  range: AdminOpsRange;
};


export type QueryAdminPersonAnalyticsArgs = {
  email?: InputMaybe<Scalars['String']['input']>;
  userId: Scalars['ID']['input'];
};


export type QueryAdminReportsArgs = {
  about?: InputMaybe<Scalars['ID']['input']>;
  after?: InputMaybe<Scalars['String']['input']>;
  createdAfter?: InputMaybe<Scalars['DateTime']['input']>;
  createdBefore?: InputMaybe<Scalars['DateTime']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
  id?: InputMaybe<Scalars['ID']['input']>;
  reason?: InputMaybe<ReportReason>;
  reporter?: InputMaybe<Scalars['String']['input']>;
  status?: InputMaybe<ReportStatus>;
  targetType?: InputMaybe<ReportTargetType>;
};


export type QueryAdminReviewArgs = {
  id: Scalars['ID']['input'];
};


export type QueryAdminReviewSignalsArgs = {
  after?: InputMaybe<Scalars['String']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
};


export type QueryAdminTaskArgs = {
  id: Scalars['ID']['input'];
};


export type QueryAdminTaskAnalyticsArgs = {
  taskId: Scalars['ID']['input'];
};


export type QueryAdminTasksArgs = {
  after?: InputMaybe<Scalars['String']['input']>;
  filter?: InputMaybe<AdminTaskFilter>;
  first?: InputMaybe<Scalars['Int']['input']>;
};


export type QueryAdminUsersArgs = {
  after?: InputMaybe<Scalars['String']['input']>;
  createdAfter?: InputMaybe<Scalars['DateTime']['input']>;
  createdBefore?: InputMaybe<Scalars['DateTime']['input']>;
  disabled?: InputMaybe<Scalars['Boolean']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
  id?: InputMaybe<Scalars['ID']['input']>;
  isWorker?: InputMaybe<Scalars['Boolean']['input']>;
  rightToWorkWaiting?: InputMaybe<Scalars['Boolean']['input']>;
  search?: InputMaybe<Scalars['String']['input']>;
};


export type QueryAdminWebsiteStatsArgs = {
  range: AdminOpsRange;
};


export type QueryAdminWikiFileArgs = {
  path: Scalars['String']['input'];
  repo?: AdminWikiRepo;
};


export type QueryAdminWikiSearchArgs = {
  first?: Scalars['Int']['input'];
  query: Scalars['String']['input'];
  repo?: AdminWikiRepo;
};


export type QueryAdminWikiTreeArgs = {
  repo?: AdminWikiRepo;
};


export type QueryCheckPromoCodeArgs = {
  code: Scalars['String']['input'];
};


export type QueryOrderArgs = {
  id?: InputMaybe<Scalars['ID']['input']>;
  taskId?: InputMaybe<Scalars['ID']['input']>;
};


export type QueryOrderReceiptArgs = {
  orderId: Scalars['ID']['input'];
};


export type QueryOrderReviewsArgs = {
  orderId: Scalars['ID']['input'];
};


export type QueryPopularTaskCategoriesArgs = {
  first?: InputMaybe<Scalars['Int']['input']>;
};


export type QueryPublicProfileArgs = {
  userId: Scalars['ID']['input'];
};


export type QueryReportsArgs = {
  after?: InputMaybe<Scalars['String']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
  status?: InputMaybe<ReportStatus>;
};


export type QueryTaskArgs = {
  id: Scalars['ID']['input'];
};


export type QueryTaskWorkerMatchesArgs = {
  taskId: Scalars['ID']['input'];
};


export type QueryTasksArgs = {
  after?: InputMaybe<Scalars['ID']['input']>;
  filter?: InputMaybe<TaskFilter>;
  first?: InputMaybe<Scalars['Int']['input']>;
  sort?: InputMaybe<TaskSort>;
};


export type QueryThreadArgs = {
  id: Scalars['ID']['input'];
};


export type QueryThreadItemsArgs = {
  before?: InputMaybe<Scalars['ID']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
  threadId: Scalars['ID']['input'];
};


export type QueryUserArgs = {
  id: Scalars['ID']['input'];
};


export type QueryWorkerArgs = {
  id: Scalars['ID']['input'];
};


export type QueryWorkersArgs = {
  filter?: InputMaybe<WorkerFilter>;
  sort?: InputMaybe<WorkerSort>;
};

/**
 * A worker's offer on a task. `Task.quotes` decides who sees which quotes. Every
 * quote a viewer gets has its price, times and message; who sent it
 * (`workerUserId`, `worker`) is only there for the task owner, that worker and
 * ops.
 */
export type Quote = {
  /**
   * When the quote stopped being live (BE-127): WITHDRAWN, its withdrawal;
   * CLOSED, the reopen that closed it; PENDING on a task that no longer takes
   * quotes, when the task was booked by someone else or cancelled. Null while
   * the quote is live, ACCEPTED (its order has `closedAt`) or EXPIRED, and when
   * the activity log has no such event (tasks closed before the log). Same
   * audience as `workerUserId`: the quoting worker, the task owner and ops; null
   * for everyone else.
   */
  closedAt?: Maybe<Scalars['DateTime']['output']>;
  createdAt: Scalars['DateTime']['output'];
  id: Scalars['ID']['output'];
  /** Pitch from the quoting worker, for anyone who can see the quote. */
  message?: Maybe<Scalars['String']['output']>;
  /** The quoted amount, for anyone who can see the quote. */
  price?: Maybe<Price>;
  /**
   * The worker's 1-2 exact slots, for anyone who can see the quote. The owner
   * picks one on `acceptQuote`.
   */
  proposedSlots: Array<TimeSlot>;
  status: QuoteStatus;
  task: Task;
  taskId: Scalars['ID']['output'];
  /**
   * The quoting worker. Same rule as `workerUserId`: the task owner, that
   * worker, and ops only; null for everyone else, guests included. `email` is
   * empty unless the viewer is that worker or the admin task dossier; the task
   * owner does not get it, even after accepting.
   */
  worker?: Maybe<User>;
  /**
   * True when the quoting worker's account is suspended (BE-108): the quote is
   * frozen, so it cannot be accepted (`COUNTERPARTY_SUSPENDED`) until ops lift
   * the suspension. Only for viewers who get `worker`; false for everyone else.
   */
  workerSuspended: Scalars['Boolean']['output'];
  /**
   * The quoting worker's user id. Only the task owner, that worker, and ops
   * (through the admin queries) get it. Null for everyone else, guests included.
   */
  workerUserId?: Maybe<Scalars['ID']['output']>;
};

/**
 * A customer asking one worker to quote on one of the customer's own OPEN tasks
 * (BE-123). Storage-only (not queryable directly): clients read it through
 * `Task.quoteInvitations`, `Task.viewerQuoteInvitation`, the thread's
 * `QUOTE_INVITED` flash and `Thread.attention`.
 *
 * An invitation never creates a quote or a booking and never touches the
 * worker's monthly quote allowance. It ends when the task stops being OPEN: no
 * state changes, everything that shows it requires the task to be OPEN.
 */
export type QuoteInvitation = {
  createdAt: Scalars['DateTime']['output'];
  customerUserId: Scalars['ID']['output'];
  /** Set when the worker chose "Not for me". The customer is never told. */
  dismissedAt?: Maybe<Scalars['DateTime']['output']>;
  id: Scalars['ID']['output'];
  taskId: Scalars['ID']['output'];
  workerUserId: Scalars['ID']['output'];
};

/**
 * Where a quote stands. There is no decline: the owner only accepts, one quote
 * per task.
 */
export enum QuoteStatus {
  /**
   * The owner accepted it and booked this worker. One per task. It stays
   * ACCEPTED after the booking ends, unless the owner reopens the task
   * (CLOSED).
   */
  Accepted = 'ACCEPTED',
  /**
   * The booking from this quote ended early (cancelled, or ended because the
   * worker's account is suspended) and the owner reopened the task. It can't
   * be accepted again.
   */
  Closed = 'CLOSED',
  /**
   * Replaced by a newer quote from the same worker on the same task (its own
   * `QUOTE_RECEIVED` flash carries the new one). Product reads omit EXPIRED rows.
   */
  Expired = 'EXPIRED',
  /**
   * Waiting for the owner. It stays PENDING while another worker is booked and
   * after that booking completes (`Task.bookingStatus`). If that booking ends
   * early and the owner reopens the task, it can be accepted.
   */
  Pending = 'PENDING',
  /** The worker withdrew it. */
  Withdrawn = 'WITHDRAWN'
}

export type RegisterWebPushSubscriptionInput = {
  /** `PushSubscription.keys.auth` (URL-safe or standard base64). */
  auth: Scalars['String']['input'];
  /** `PushSubscription.endpoint`. Must be https. */
  endpoint: Scalars['String']['input'];
  /** `PushSubscription.keys.p256dh` (URL-safe or standard base64). */
  p256dh: Scalars['String']['input'];
};

/**
 * A trust-and-safety report against a task, worker profile, user, or review.
 * Reporters see the create payload. Ops list via `@admin` `adminReports`
 * (and the BE-40 env-allowlist `reports` query). There is no public list.
 */
export type Report = {
  createdAt: Scalars['DateTime']['output'];
  details?: Maybe<Scalars['String']['output']>;
  id: Scalars['ID']['output'];
  reason: ReportReason;
  /**
   * Live reporter User when the account still exists. Admin-shaped for ops
   * (email, verification, disabled). Null if the user row was deleted.
   */
  reporter?: Maybe<User>;
  /** Email snapshot at report time. Useful if the user row is later deleted. */
  reporterEmail?: Maybe<Scalars['String']['output']>;
  reporterUserId: Scalars['ID']['output'];
  status: ReportStatus;
  targetId: Scalars['ID']['output'];
  /**
   * Snapshot label at report time: task title, worker legal name, or user
   * profile name. Use this for TASK title in the ops inbox.
   */
  targetLabel?: Maybe<Scalars['String']['output']>;
  targetType: ReportTargetType;
  /** Snapshot URL on slashie.app for ops (task or worker page). */
  targetUrl?: Maybe<Scalars['String']['output']>;
  updatedAt: Scalars['DateTime']['output'];
};

export type ReportPage = {
  items: Array<Report>;
  /** Opaque cursor (`report` id) for the next page, or null when there are no more items. */
  nextCursor?: Maybe<Scalars['String']['output']>;
};

export enum ReportReason {
  Harassment = 'HARASSMENT',
  IllegalOrProhibited = 'ILLEGAL_OR_PROHIBITED',
  Other = 'OTHER',
  Scam = 'SCAM',
  Spam = 'SPAM'
}

export enum ReportStatus {
  Actioned = 'ACTIONED',
  Dismissed = 'DISMISSED',
  Open = 'OPEN',
  Reviewed = 'REVIEWED'
}

export enum ReportTargetType {
  /**
   * A chat message (`ThreadItem` id). The reporter must be able to see it and not
   * be its author; the message text is stored as `targetLabel` for review.
   */
  Message = 'MESSAGE',
  Review = 'REVIEW',
  Task = 'TASK',
  User = 'USER',
  Worker = 'WORKER'
}

/**
 * One party's review of the other party on a completed order.
 * Stars are 1–5. `comment` is optional. Hidden rows stay in the database.
 */
export type Review = {
  /** Author's public photo. Null when the account is deleted or has none. */
  authorAvatarUrl?: Maybe<Scalars['String']['output']>;
  /**
   * First word of the author's public name. Null when the account is deleted
   * or has no name. Not the legal name.
   */
  authorFirstName?: Maybe<Scalars['String']['output']>;
  /**
   * First letter of the last word of the author's public name, in upper case,
   * for avatar initials. Null when the account is deleted, has no name, or
   * the public name is one word. The full last name is never sent.
   */
  authorLastInitial?: Maybe<Scalars['String']['output']>;
  authorRole: ReviewPartyRole;
  authorUserId: Scalars['ID']['output'];
  comment?: Maybe<Scalars['String']['output']>;
  createdAt: Scalars['DateTime']['output'];
  /** Submit time plus 48 hours. Edits after this instant are rejected. */
  editableUntil: Scalars['DateTime']['output'];
  /** Set when the author or an admin soft-hides the review. The row is kept. */
  hiddenAt?: Maybe<Scalars['DateTime']['output']>;
  id: Scalars['ID']['output'];
  /**
   * Job title from the order snapshot, or the first category when the title
   * is empty.
   */
  jobTitle?: Maybe<Scalars['String']['output']>;
  orderId: Scalars['ID']['output'];
  stars: Scalars['Int']['output'];
  subjectUserId: Scalars['ID']['output'];
  taskId: Scalars['ID']['output'];
  updatedAt: Scalars['DateTime']['output'];
};

/**
 * Light abuse signals stored on the review for the ops queue.
 * Not returned on the public review type.
 */
export enum ReviewAbuseFlag {
  Burst = 'BURST',
  IdenticalText = 'IDENTICAL_TEXT',
  ReviewThenDelete = 'REVIEW_THEN_DELETE'
}

/** Who hid a review: its author, or an admin at Slashie. */
export enum ReviewHiddenBy {
  Author = 'AUTHOR',
  Slashie = 'SLASHIE'
}

/** Which side of a completed order wrote the review. */
export enum ReviewPartyRole {
  Customer = 'CUSTOMER',
  Worker = 'WORKER'
}

export enum RightToWorkMethod {
  /**
   * A British or Irish passport, checked by an admin who meets or calls the
   * worker (BE-174), until a provider is connected. No photo, copy or passport
   * number is uploaded or kept.
   */
  ManualPassport = 'MANUAL_PASSPORT',
  /** A British or Irish passport, checked by a provider. */
  Passport = 'PASSPORT',
  /** A Home Office share code, checked by hand on gov.uk. */
  ShareCode = 'SHARE_CODE'
}

export type SaveWorkerSetupStepInput = {
  bio?: InputMaybe<Scalars['String']['input']>;
  /** Private DOB on the user (`profile.details`). */
  dateOfBirth?: InputMaybe<Scalars['DateTime']['input']>;
  firstName?: InputMaybe<Scalars['String']['input']>;
  lastName?: InputMaybe<Scalars['String']['input']>;
  /** Full legal/display name. Alternative to `firstName` + `lastName` (`profile.details`). */
  legalName?: InputMaybe<Scalars['String']['input']>;
  location?: InputMaybe<LocationInput>;
  /**
   * Portfolio photos (`verify.portfolio`), up to 12: the URLs returned by
   * `finalizePortfolioImage`, and nothing else. A link to another host, or to a
   * photo that is not this worker's own portfolio upload, fails with
   * `INVALID_PORTFOLIO_URL` (BE-126). More than 12: `TOO_MANY_PORTFOLIO_URLS`.
   */
  portfolioUrls?: InputMaybe<Array<Scalars['String']['input']>>;
  /** Primary trade (`services.skills`). Required when saving that step. */
  primaryCategory?: InputMaybe<WorkerPrimaryCategory>;
  /**
   * Qualifications / certifications (`services.experience`). Max 10 items,
   * each 2–40 characters after trim; duplicates are dropped.
   */
  qualifications?: InputMaybe<Array<Scalars['String']['input']>>;
  /**
   * Service area radius and label (`area.travel`). `radiusMiles` here takes
   * precedence over the flat `travelRadiusMiles` when both are supplied.
   */
  serviceArea?: InputMaybe<ServiceAreaInput>;
  /** Additional skills/tags (`services.skills`). */
  skills?: InputMaybe<Array<Scalars['String']['input']>>;
  /** Sub-step being saved, e.g. `profile.details`, `services.skills`, `review.submit`. */
  subStep: Scalars['String']['input'];
  tagline?: InputMaybe<Scalars['String']['input']>;
  /** Travel radius in miles (`area.travel`). */
  travelRadiusMiles?: InputMaybe<Scalars['Float']['input']>;
  yearsExperience?: InputMaybe<Scalars['Int']['input']>;
};

/**
 * Join row recording that a user saved a worker. Storage-only (not queryable
 * directly); surfaced through `worker.viewer.isSaved`.
 */
export type SavedWorker = {
  createdAt: Scalars['DateTime']['output'];
  id: Scalars['ID']['output'];
  userId: Scalars['ID']['output'];
  workerId: Scalars['ID']['output'];
};

/**
 * A total (defaults to the agreed price), an optional note and the payment
 * methods (default: the worker's saved `preferredPaymentMethods`, else the ones
 * the task accepted, else Cash).
 */
export type SendOrderInvoiceInput = {
  /** In pounds, at most two decimals, above 0 and at most 100000. */
  amount?: InputMaybe<Scalars['Float']['input']>;
  /** At most 500 characters. Blank reads as none. */
  note?: InputMaybe<Scalars['String']['input']>;
  /** At least one when given. Unknown values are dropped. */
  paymentMethods?: InputMaybe<Array<TaskPaymentMethod>>;
};

/**
 * How far a worker travels from their base location, plus an optional
 * human-readable label (for example "Camden & Islington").
 */
export type ServiceArea = {
  /** Display label for the covered area, e.g. "Camden & Islington (~5 miles)". */
  label?: Maybe<Scalars['String']['output']>;
  /** Travel radius from the worker's preferred location, in miles. */
  radiusMiles?: Maybe<Scalars['Float']['output']>;
};

export type ServiceAreaInput = {
  /** Display label for the covered area. */
  label?: InputMaybe<Scalars['String']['input']>;
  /** Travel radius in miles. Must be greater than 0 and at most 50. */
  radiusMiles?: InputMaybe<Scalars['Float']['input']>;
};

export type SetWorkerTaxDetailsInput = {
  kind: WorkerTaxDetailsKind;
  /** The number as typed. Spaces and dashes are ignored. */
  value: Scalars['String']['input'];
};

/**
 * What the person agreed to on the sign-up screen (BE-128): the one line "By
 * continuing, you confirm you're 18 or over and agree to the Terms and Privacy
 * Policy". Sending it records both, with the Terms version shown.
 */
export type SignUpConsentInput = {
  /**
   * The Terms page's Last updated date the screen linked to, `YYYY-MM-DD`
   * (e.g. `2026-07-08`). Not a known version: `TERMS_VERSION_UNKNOWN`.
   */
  termsVersion: Scalars['String']['input'];
};

export enum SortDirection {
  Asc = 'ASC',
  Desc = 'DESC'
}

export type Subscription = {
  _empty?: Maybe<Scalars['String']['output']>;
  /**
   * A new item visible to the viewer, in any of their threads (messages and
   * flashes). Requires a JWT on the WebSocket connection
   * (`connectionParams.Authorization`).
   */
  threadItemAdded: ThreadItem;
};

export type Task = {
  /**
   * Where the task's booking stands, for anyone who can open the task, guests
   * included. It never says who is booked. A worker whose quote is still
   * PENDING reads BOOKED as "Booked by someone else" and COMPLETED as "Task
   * completed"; no flash tells them.
   */
  bookingStatus: TaskBookingStatus;
  /**
   * The task's price. Null: an open budget, where workers quote their own price
   * (BE-139).
   */
  budget?: Maybe<TaskBudget>;
  /**
   * True when the viewer is the task owner and `reopenTask` would succeed: a
   * cancelled task, a booking that was cancelled, or a booking whose worker's
   * account is suspended. False for everyone else, ops included.
   */
  canReopen: Scalars['Boolean']['output'];
  /**
   * Open category tags (1 to 10), as the poster typed them. Search and
   * `TaskFilter.category` match any of them, ignoring case.
   */
  categories: Array<Scalars['String']['output']>;
  /**
   * When the task stopped taking quotes (BE-127): its latest booking or
   * cancellation. Null while OPEN or DRAFT, and when the activity log has no
   * such event (tasks closed before the log). The owner and ops only; null for
   * everyone else.
   */
  closedAt?: Maybe<Scalars['DateTime']['output']>;
  /** When the task row was created. Persisted on `createTask`. */
  createdAt: Scalars['DateTime']['output'];
  /** Task date/time preference. */
  datetime?: Maybe<TaskDateTime>;
  /**
   * Longer description of the work required. Optional: an empty string when the
   * poster wrote none (BE-153). Plain text, or HTML limited to `p`, `br`, `b`,
   * `strong`, `i`, `em`, `u`, `ul`, `ol`, `li` and `div` with no attributes;
   * the API removes everything else on save.
   */
  description: Scalars['String']['output'];
  /**
   * True when Slashie suspended the task (`suspension.bySlashie`). False when it
   * is suspended only because the poster's account is suspended.
   * @deprecated Use `suspension.bySlashie`.
   */
  hidden: Scalars['Boolean']['output'];
  /** Task identifier. */
  id: Scalars['ID']['output'];
  /** Gallery image URLs; resolved from object storage under `tasks/<taskId>/` (not stored in MongoDB). */
  images: Array<Scalars['String']['output']>;
  /**
   * The poster marked the task urgent (BE-149), which needs Slashie Pro when it
   * is set. Clients show an "Urgent" tag. It stays if the poster's Pro ends.
   */
  isUrgent: Scalars['Boolean']['output'];
  /** Coordinates and label. Exact point and address for the poster and the accepted worker; town and public point for everyone else. Radius filters and distance sort use the public point. */
  location: TaskLocation;
  /**
   * The authenticated viewer's order on this task, if they are customer or worker. Null for guests or non-parties.
   * Replaces `order(taskId:)` on task detail pages.
   */
  orders: Array<Order>;
  /**
   * The first of Cash and Bank transfer the poster accepts. Null when they
   * accept card only, or on a task saved without a method.
   * @deprecated Use `paymentMethods` (BE-148): a task can accept several.
   */
  paymentMethod?: Maybe<TaskPaymentMethod>;
  /**
   * Every payment method the poster accepts (BE-148), in the order Cash, Bank
   * transfer, Pay by card. An older task answers its one method. Empty only on
   * a task saved without one.
   */
  paymentMethods: Array<TaskPaymentMethod>;
  /**
   * Poster (task owner). Always resolves when task data is available.
   * Public and pending-quote viewers get the redacted `User` shell (name and
   * avatar via the same helper as `Query.user`; email blanked). The accepted
   * worker (accepted quote or live order) also gets the poster's `email` and
   * verified flags; owner-only fields (orders, threads, achievements, settings,
   * pending contact changes, verification timestamps) stay empty for them. For a
   * profile peek whose schema cannot request private fields, use `user(id:)`.
   */
  poster?: Maybe<User>;
  /**
   * Owner only; null for everyone else. How many workers the owner may ask about
   * this task now (BE-149): 1 without Slashie Pro, 30 with it, read from the
   * account's Pro.
   */
  quoteInvitationLimit?: Maybe<Scalars['Int']['output']>;
  /**
   * Owner only; null for everyone else. While the task is OPEN: the workers
   * asked who have no live quote (PENDING or ACCEPTED) on it, newest first,
   * including ones who chose "Not for me" (the customer is not told). Empty when
   * the task is not OPEN.
   */
  quoteInvitations?: Maybe<Array<TaskQuoteInvitation>>;
  /**
   * Owner only; null for everyone else. How many more workers the owner may ask
   * about this task: the limit less every invitation sent on it, also one the
   * worker dismissed or answered with a quote (so it can be lower than
   * `quoteInvitationLimit` less the length of `quoteInvitations`). Never below
   * 0: an account whose Pro ended keeps what it sent.
   */
  quoteInvitationsLeft?: Maybe<Scalars['Int']['output']>;
  /**
   * The latest quote per worker, newest first (EXPIRED and WITHDRAWN never
   * appear). Every quote returned has its price, times and message; who sent it
   * (`Quote.workerUserId`, `Quote.worker`) is only there for the task owner and
   * for the viewer's own quote.
   * - Task owner, and ops through the admin queries (`adminTask`,
   *   `adminTasks`, `adminUpdateTask`): every worker's quote, any status, with
   *   the worker.
   * - Everyone else, guests included: while the task is OPEN, the PENDING
   *   quotes without the worker, plus the viewer's own quote at any status.
   *   Once the task is not OPEN (booked or cancelled), only the viewer's own
   *   quote; guests get an empty list.
   */
  quotes: Array<Quote>;
  /** Workflow status of the task. */
  status: TaskStatus;
  /**
   * Why the task is suspended, for its owner, its parties (workers with a quote
   * or a booking on it) and ops. Null when it is not suspended. Nobody else can
   * reach a suspended task: it is in no public list, and `task(id)` throws
   * `NOT_FOUND` for them.
   */
  suspension?: Maybe<TaskSuspension>;
  /**
   * The task's activity log, oldest first: one entry per event, resolved for
   * the viewer when read. Chat messages are not events.
   * - Task owner, and ops through the admin queries: every event, with
   *   `actor` and `worker`.
   * - Suspension lines (`TASK_SUSPENDED`, `TASK_UNSUSPENDED`) only for the
   *   owner, ops and the task's parties (workers with a quote or a booking on
   *   it), never with an `actor`.
   * - Everyone else, guests included:
   *   - task created, edited, cancelled and reopened, with the poster as
   *     `actor` (an ops edit has no `actor`);
   *   - every quote event, without `actor` or `worker`, unless it is about the
   *     viewer's own quote. `QUOTE_ACCEPTED` is the "booked" line;
   *   - booking events (reschedule and cancellation requests and their
   *     answers, withdrawals and lapses, done, failed, conflict, completed,
   *     cancelled booking, reviews) only on the viewer's own booking, with the
   *     owner as `actor` on the owner's events.
   */
  timeline: Array<TaskTimelineEvent>;
  /** Short title shown in lists and search. */
  title: Scalars['String']['output'];
  /**
   * Only for the invited worker; null for everyone else. Null as well when the
   * task is not OPEN or suspended, or when the worker has a live quote on it.
   */
  viewerQuoteInvitation?: Maybe<ViewerQuoteInvitation>;
  /** Non-owner task detail views (PostHog, last 90 days). Public; 0 when PostHog is unavailable. */
  views: Scalars['Int']['output'];
};

/**
 * Share of jobs in one achievements panel.
 * Percents are rounded to one decimal and adjusted so the panel sums to 100.
 */
export type TaskAchievementCategoryShare = {
  category: Scalars['String']['output'];
  count: Scalars['Int']['output'];
  percent: Scalars['Float']['output'];
};

/**
 * Most common area in one achievements panel.
 * The label drops a leading street segment when the stored place is comma-separated.
 */
export type TaskAchievementLocationStat = {
  count: Scalars['Int']['output'];
  label: Scalars['String']['output'];
};

/**
 * Where a task's booking stands (`Task.bookingStatus`), from its latest
 * booking. The same for every viewer.
 */
export enum TaskBookingStatus {
  /** The task has a live booking. */
  Booked = 'BOOKED',
  /** The booking completed. It can't be reopened. */
  Completed = 'COMPLETED',
  /**
   * No live or completed booking: nobody is booked (yet, or again after a
   * reopen), or the booking was cancelled and the owner has not reopened the
   * task.
   */
  None = 'NONE'
}

/**
 * A task's price. A task with no budget (`Task.budget` null) has an open budget:
 * workers quote their own price (BE-139).
 */
export type TaskBudget = {
  amount: Scalars['Float']['output'];
  currency: Currency;
  /** The poster's own unit (e.g. "per room"), only with `CUSTOM`; null otherwise. */
  customUnit?: Maybe<Scalars['String']['output']>;
  /** @deprecated Use `Task.paymentMethod` (BE-139), set on open-budget tasks too. */
  paymentMethod: TaskPaymentMethod;
  /** @deprecated Use `unit` (BE-139). PER_HOUR and PER_DAY as before; every other unit reads ONE_OFF. */
  type: TaskBudgetType;
  /**
   * What the amount is for. Older tasks read from their `type`: per hour, per day,
   * else `TOTAL`.
   */
  unit: TaskBudgetUnit;
};

/**
 * A price for a task (BE-139). `amount` above zero (`INVALID_BUDGET`). Send
 * `unit` (and `customUnit` with `CUSTOM`: 1 to 30 characters on one line, else
 * `INVALID_BUDGET_UNIT`); without `unit`, the older `type` is read as per hour,
 * per day or `TOTAL`. `paymentMethod` here is for older apps: send the task's
 * `paymentMethod` instead.
 *
 * A `unit` other than `TOTAL` is a Slashie Pro feature (BE-149): without Pro on
 * the poster's account it is refused with `PRO_REQUIRED`. On `updateTask` the
 * unit the task already has (with the same `customUnit`) is always accepted, so
 * its amount can still change, and `TOTAL` never needs Pro. An input with no
 * `unit` (an app released before units) is not gated yet.
 */
export type TaskBudgetInput = {
  amount: Scalars['Float']['input'];
  currency: Currency;
  customUnit?: InputMaybe<Scalars['String']['input']>;
  paymentMethod?: InputMaybe<TaskPaymentMethod>;
  type?: InputMaybe<TaskBudgetType>;
  unit?: InputMaybe<TaskBudgetUnit>;
};

/** Deprecated with `TaskBudget.type` (BE-139): read `TaskBudget.unit`. */
export enum TaskBudgetType {
  OneOff = 'ONE_OFF',
  PerDay = 'PER_DAY',
  PerHour = 'PER_HOUR'
}

/**
 * What the budget's amount is for (BE-139). Clients show the known units in the
 * reader's language; `CUSTOM` is the poster's own words, in
 * `TaskBudget.customUnit`, shown as typed.
 */
export enum TaskBudgetUnit {
  Custom = 'CUSTOM',
  PerDay = 'PER_DAY',
  PerHour = 'PER_HOUR',
  PerItem = 'PER_ITEM',
  PerVisit = 'PER_VISIT',
  PerWeek = 'PER_WEEK',
  /** A price for the whole job. */
  Total = 'TOTAL'
}

export enum TaskContactMethod {
  /** Share the email from the poster's profile. */
  Email = 'EMAIL',
  /** Keep communication inside the app only. */
  InApp = 'IN_APP',
  /** Share the phone number from the poster's profile. */
  Phone = 'PHONE'
}

export type TaskDateTime = {
  date?: Maybe<Scalars['String']['output']>;
  time?: Maybe<Scalars['String']['output']>;
  type: TaskDateTimeType;
};

export type TaskDateTimeInput = {
  date?: InputMaybe<Scalars['String']['input']>;
  time?: InputMaybe<Scalars['String']['input']>;
  type: TaskDateTimeType;
};

export enum TaskDateTimeType {
  Before = 'BEFORE',
  Exact = 'EXACT',
  Flexible = 'FLEXIBLE'
}

/**
 * A task field that an edit can change. `STATUS` and `HIDDEN` only change in an
 * ops edit. `HIDDEN` is only on edits logged before BE-108: hiding a task is now
 * a suspension (`TASK_SUSPENDED`).
 */
export enum TaskEditableField {
  Budget = 'BUDGET',
  Categories = 'CATEGORIES',
  ContactMethod = 'CONTACT_METHOD',
  Datetime = 'DATETIME',
  Description = 'DESCRIPTION',
  Hidden = 'HIDDEN',
  Location = 'LOCATION',
  Status = 'STATUS',
  Title = 'TITLE',
  /** The urgent mark was added or removed (BE-149). */
  Urgent = 'URGENT'
}

/**
 * Shared list filter for discovery `tasks` and My Tasks hub lists
 * (`User.tasksPosted`, `User.quotedTasks`, `worker.quotedTasks`).
 *
 * Per-query handling:
 * - `lat`/`lng`/`radiusMiles`: used by `tasks` (map discovery); ignored by hub list fields.
 * - `status`: applies to hub list fields; **ignored by `tasks`** (discovery is OPEN-only, enforced server-side).
 * - `ownerUserId` and `hubSection`: apply to hub list fields; **ignored by `tasks`**.
 * - `search`, `category`, and the date-range fields apply to every list above.
 *
 * Hub section narrowing keeps the Open / Booked / Completed IA. It does not merge
 * those sections into one list. Hosted vs Quoted stays which field returned the
 * task (`tasksPosted` vs `quotedTasks` / `worker.quotedTasks`); a task can be in both.
 */
export type TaskFilter = {
  /** Inclusive upper bound on the raw `budget.amount`, whatever the budget type. */
  budgetMax?: InputMaybe<Scalars['Float']['input']>;
  /**
   * Inclusive lower bound on the raw `budget.amount`, whatever the budget's unit.
   * Must be >= 0 and <= `budgetMax` (`INVALID_BUDGET_RANGE`). Open-budget tasks
   * always match (BE-139).
   */
  budgetMin?: InputMaybe<Scalars['Float']['input']>;
  /** Tasks that have this category: case-insensitive exact match on any of `categories`. */
  category?: InputMaybe<Scalars['String']['input']>;
  /** Inclusive lower bound on `createdAt` (`createdAt >= value`). */
  createdAfter?: InputMaybe<Scalars['DateTime']['input']>;
  /** Inclusive upper bound on `createdAt` (`createdAt <= value`). */
  createdBefore?: InputMaybe<Scalars['DateTime']['input']>;
  /**
   * Narrow My Tasks hub sections. Omit to include Open, Booked, and Completed.
   * An empty list matches nothing. Hub lists only. Ignored by discovery `tasks`.
   */
  hubSection?: InputMaybe<Array<MyTaskHubSection>>;
  /** Map center latitude; defaults to central London when omitted. Used by `tasks` only. */
  lat?: InputMaybe<Scalars['Float']['input']>;
  /** Map center longitude; defaults to central London when omitted. Used by `tasks` only. */
  lng?: InputMaybe<Scalars['Float']['input']>;
  /** Task poster (`Task.user` / `createdByUserId`). Hub lists only. Ignored by discovery `tasks`. */
  ownerUserId?: InputMaybe<Scalars['ID']['input']>;
  /**
   * Map radius in miles from the center point (capped at 50). Omit (or null) for no
   * radius limit: every open task, nearest first. Must be greater than 0
   * (`INVALID_RADIUS`). Used by `tasks` only.
   */
  radiusMiles?: InputMaybe<Scalars['Float']['input']>;
  /**
   * Inclusive lower bound on the task's scheduled date (`datetime.date`). Compared at day granularity.
   * On discovery `tasks`, FLEXIBLE and undated tasks still match; My Tasks lists exclude them.
   */
  scheduledAfter?: InputMaybe<Scalars['DateTime']['input']>;
  /**
   * Inclusive upper bound on the task's scheduled date (`datetime.date`). Compared at day granularity.
   * On discovery `tasks`, FLEXIBLE and undated tasks still match; My Tasks lists exclude them.
   */
  scheduledBefore?: InputMaybe<Scalars['DateTime']['input']>;
  /** Case-insensitive substring match on title, description, place name, and any category. */
  search?: InputMaybe<Scalars['String']['input']>;
  /** Poster/worker inbox: constrain by task status(es). Omit for all statuses. Ignored by `tasks`. */
  status?: InputMaybe<Array<TaskStatus>>;
};

/** Map-backed coordinates and place label used for discovery and distance. */
export type TaskLocation = {
  /** Exact address. Participants only; null for everyone else. */
  address?: Maybe<Scalars['String']['output']>;
  /**
   * Latitude. Exact for participants; for everyone else a fixed public point up
   * to about 250 m from the real one (the same on every request).
   */
  lat?: Maybe<Scalars['Float']['output']>;
  /** Longitude. Same rule as `lat`. */
  lng?: Maybe<Scalars['Float']['output']>;
  /** Town or locality only (e.g. "Bushey"), for everyone. Stored that way on save. */
  name?: Maybe<Scalars['String']['output']>;
};

export type TaskLocationInput = {
  /** Full street address for the task location. */
  address: Scalars['String']['input'];
  /** Latitude in decimal degrees. */
  lat: Scalars['Float']['input'];
  /** Longitude in decimal degrees. */
  lng: Scalars['Float']['input'];
  /** Place name or label from the map provider (for example Mapbox). */
  name: Scalars['String']['input'];
};

/** Cursor page for ops task lists (`adminTasks`). Newest first. */
export type TaskPage = {
  items: Array<Task>;
  /** Opaque cursor (task id) for the next page, or null when there are no more items. */
  nextCursor?: Maybe<Scalars['String']['output']>;
};

/**
 * A way the poster will pay the worker. The customer pays the worker directly:
 * Slashie takes no cut and never processes, holds or settles a job's payment.
 */
export enum TaskPaymentMethod {
  /** Payment by bank transfer. */
  BankTransfer = 'BANK_TRANSFER',
  /**
   * Pay by card (BE-148), directly to the worker, by whatever means the two of
   * them use. Not a card charged through Slashie. Only in `paymentMethods`: the
   * older single `paymentMethod` fields never answer it.
   */
  Card = 'CARD',
  /** Cash payment on completion or as agreed. */
  Cash = 'CASH'
}

/**
 * A worker the owner asked to quote, with the identity the public profile
 * exposes (a deleted account reads "Deleted user" with no avatar).
 */
export type TaskQuoteInvitation = {
  avatarUrl?: Maybe<Scalars['String']['output']>;
  createdAt: Scalars['DateTime']['output'];
  name: Scalars['String']['output'];
  workerUserId: Scalars['ID']['output'];
};

/**
 * Sort order for list queries. Supplied as a sibling argument to `filter` (never nested inside it).
 * When omitted, all list queries default to `CREATED_AT` `DESC` (except `tasks` with a geo center, which
 * defaults to nearest-first distance ordering).
 */
export type TaskSort = {
  direction: SortDirection;
  field: TaskSortField;
};

export enum TaskSortField {
  /** Sort by task creation time. */
  CreatedAt = 'CREATED_AT',
  /**
   * Sort by distance from the map center. Valid on `tasks` only, and only when `filter.lat` and
   * `filter.lng` are provided; rejected on other queries or without coordinates.
   */
  Distance = 'DISTANCE',
  /** Sort by the task's scheduled date/time; tasks without a schedulable date sort last. */
  ScheduledAt = 'SCHEDULED_AT',
  /** Sort alphabetically by title (case-insensitive). */
  Title = 'TITLE'
}

export enum TaskStatus {
  /** A worker has been chosen. */
  Awarded = 'AWARDED',
  /** Task cancelled. */
  Cancelled = 'CANCELLED',
  /** Draft task not yet visible. */
  Draft = 'DRAFT',
  /** Open for worker quotes. */
  Open = 'OPEN'
}

/**
 * Why a task is suspended (BE-108). A suspended task is frozen, not deleted: it
 * is in no public list, only its owner and parties (workers with a quote or a
 * booking on it) can open it, and nothing on it can be quoted, accepted,
 * withdrawn, edited, cancelled, reopened, rescheduled, marked done or failed,
 * reviewed or messaged (`TASK_SUSPENDED`). Nothing is rewritten on suspend, so
 * lifting it restores the task exactly as it was. Both reasons can apply at
 * once; each is lifted on its own.
 */
export type TaskSuspension = {
  /**
   * Slashie suspended the task. Only ops lift it: tell the owner to contact
   * support. It cannot be reopened.
   */
  bySlashie: Scalars['Boolean']['output'];
  /** The poster's account is suspended. Lifted when ops re-enable the account. */
  posterSuspended: Scalars['Boolean']['output'];
};

/** Which suspension a `TASK_SUSPENDED` or `TASK_UNSUSPENDED` line set or lifted. */
export enum TaskSuspensionReason {
  /** The poster's account was suspended or re-enabled. */
  PosterSuspended = 'POSTER_SUSPENDED',
  /** Slashie (ops) suspended or unsuspended the task. */
  Slashie = 'SLASHIE'
}

/**
 * One line of a task's activity log: what happened, who did it, and when.
 * `Task.timeline` decides per viewer which lines they get and who they see.
 */
export type TaskTimelineEvent = {
  /**
   * Who did it. Null when the viewer may not know (another worker's quote
   * event, the booked line, an ops edit, a suspension line), and when nobody did
   * (`CANCELLATION_LAPSED`, `RESCHEDULE_LAPSED`, an automatic `ORDER_COMPLETED`).
   */
  actor?: Maybe<User>;
  /** True when the viewer did it. */
  byViewer: Scalars['Boolean']['output'];
  /** `TASK_UPDATED`: the fields that changed. Empty for every other type. */
  changedFields: Array<TaskEditableField>;
  /**
   * `TASK_UPDATED`: `{ fields }` with the changed field names, plus
   * `admin: true` for an ops edit. `{}` for every other type.
   * @deprecated Use `changedFields`.
   */
  data: Scalars['JSON']['output'];
  /**
   * `TASK_SUSPENDED` and `TASK_UNSUSPENDED`: which suspension was set or
   * lifted. Null for every other type.
   */
  suspensionReason?: Maybe<TaskSuspensionReason>;
  timestamp: Scalars['DateTime']['output'];
  type: TaskTimelineEventType;
  /**
   * The worker a quote or booking event is about. Only the task owner (and
   * ops) and that worker get it; null for everyone else and on task events.
   */
  worker?: Maybe<User>;
};

/**
 * What happened. Quote and booking events have the same names as the Messages
 * flashes they come with (`FlashKind`), except that both kinds of quote send
 * are `QUOTE_RECEIVED` there. `RESCHEDULE_WITHDRAWN`, `RESCHEDULE_LAPSED`,
 * `CANCELLATION_WITHDRAWN` and `CANCELLATION_LAPSED` are in the log only, with no
 * flash.
 */
export enum TaskTimelineEventType {
  /** The actor refused the other party's request to cancel. */
  CancellationDeclined = 'CANCELLATION_DECLINED',
  /** A request to cancel lapsed unanswered at the booked start. No actor. */
  CancellationLapsed = 'CANCELLATION_LAPSED',
  /** The actor asked to cancel the booking. */
  CancellationRequested = 'CANCELLATION_REQUESTED',
  /** The actor withdrew their own request to cancel. */
  CancellationWithdrawn = 'CANCELLATION_WITHDRAWN',
  /** The customer (the actor) disputed the invoice. The reason is never in the log. */
  InvoiceDisputed = 'INVOICE_DISPUTED',
  /** The worker (the actor) marked the invoice paid: the job is completed. */
  InvoicePaid = 'INVOICE_PAID',
  /**
   * The worker (the actor) sent an invoice, or replaced it (BE-155). The log
   * never has the amount or the note.
   */
  InvoiceSent = 'INVOICE_SENT',
  /**
   * The booking was cancelled: the actor cancelled it on their own (until 24
   * hours before the booked start, BE-125), accepted the other party's request
   * to cancel, or both parties marked it failed (the actor second).
   */
  OrderCancelled = 'ORDER_CANCELLED',
  /**
   * Before BE-155: the job was completed by both parties marking it done, or 7
   * days after one did (no actor). No longer logged; see `INVOICE_PAID`.
   */
  OrderCompleted = 'ORDER_COMPLETED',
  /** One party marked the job done and the other failed (the actor second). */
  OrderConflict = 'ORDER_CONFLICT',
  /** The actor marked the job done; the other party has 7 days to answer. */
  OrderMarkedDone = 'ORDER_MARKED_DONE',
  /** The actor marked the job failed. The reason is never in the log. */
  OrderMarkedFailed = 'ORDER_MARKED_FAILED',
  /**
   * The owner accepted a quote: the task is booked. The other quotes stay
   * PENDING and get no line of their own.
   */
  QuoteAccepted = 'QUOTE_ACCEPTED',
  /** A worker sent a quote. */
  QuoteSent = 'QUOTE_SENT',
  /** A worker replaced their pending quote with a new one. */
  QuoteUpdated = 'QUOTE_UPDATED',
  /** A worker withdrew their pending quote. */
  QuoteWithdrawn = 'QUOTE_WITHDRAWN',
  /** The actor accepted the other party's new time. */
  RescheduleConfirmed = 'RESCHEDULE_CONFIRMED',
  /** The actor declined the other party's new time; the booking keeps its time. */
  RescheduleDeclined = 'RESCHEDULE_DECLINED',
  /**
   * A request for new times lapsed unanswered at the booked start: the booking
   * keeps its time (BE-125). No actor.
   */
  RescheduleLapsed = 'RESCHEDULE_LAPSED',
  /**
   * The actor asked to move the booking to a new time, or answered the other
   * party's request with new times of their own, which replace it (BE-125).
   */
  RescheduleRequested = 'RESCHEDULE_REQUESTED',
  /** The actor withdrew their own request for a new time. */
  RescheduleWithdrawn = 'RESCHEDULE_WITHDRAWN',
  /** The actor left a review. The log never has the stars or the text. */
  ReviewLeft = 'REVIEW_LEFT',
  /** The poster cancelled the task before anyone was booked. */
  TaskCancelled = 'TASK_CANCELLED',
  /** The poster posted the task. */
  TaskCreated = 'TASK_CREATED',
  /**
   * The poster reopened the task for quotes (`reopenTask`): a cancelled task, a
   * booking that was cancelled, or a booking whose worker's account is
   * suspended.
   */
  TaskReopened = 'TASK_REOPENED',
  /**
   * The task was suspended (`suspensionReason`). No actor. Only the owner, ops
   * and the task's parties get this line.
   */
  TaskSuspended = 'TASK_SUSPENDED',
  /**
   * A suspension was lifted (`suspensionReason`); the task may still be
   * suspended for the other reason. Same visibility as `TASK_SUSPENDED`.
   */
  TaskUnsuspended = 'TASK_UNSUSPENDED',
  /** The task was edited (`changedFields`). */
  TaskUpdated = 'TASK_UPDATED',
  /**
   * The worker (the actor) said they are on the way (BE-180). The log never has
   * the time they gave.
   */
  WorkerOnTheWay = 'WORKER_ON_THE_WAY'
}

/** A worker who fits one of the viewer's own OPEN tasks (BE-149, Find worker). */
export type TaskWorkerMatch = {
  /**
   * The owner already asked this worker about this task (also after "Not for
   * me"): show them as asked, with no way to ask again.
   */
  alreadyAsked: Scalars['Boolean']['output'];
  /**
   * Miles from the task to the worker's public point (never their exact base),
   * to one decimal place.
   */
  distanceMiles: Scalars['Float']['output'];
  /**
   * The task's categories this worker fits, as the poster typed them: by their
   * trade, or by one of their skills. Never empty.
   */
  matchedCategories: Array<Scalars['String']['output']>;
  /** The worker, as their public profile shows them. */
  worker: Worker;
};

/**
 * A conversation. Only participants can read it; each sees only the items whose
 * `visibleTo` includes them.
 */
export type Thread = {
  /**
   * The next step waiting on the viewer. Null when nothing is waiting, including
   * on a system thread, for a worker who was not awarded the task (except
   * `QUOTE_INVITATION` while they were asked to quote on the OPEN task), and
   * while the task or the other party on the booking is suspended.
   */
  attention?: Maybe<ThreadAttention>;
  /** The viewer blocked `otherParty`. */
  blockedByMe: Scalars['Boolean']['output'];
  /**
   * True when the viewer may `sendMessage` here: they are the owner or the
   * booked worker, a quote was accepted (or an order exists), neither has
   * blocked the other, and nothing is suspended (the task, or either account).
   * Once unlocked it stays unlocked, also after completion or cancellation. On a
   * reopened task the pair is the owner and the latest booked worker.
   */
  canSend: Scalars['Boolean']['output'];
  createdAt: Scalars['DateTime']['output'];
  id: Scalars['ID']['output'];
  kind: ThreadKind;
  /** Latest item visible to the viewer. */
  lastItem?: Maybe<ThreadItem>;
  /**
   * The other person: the owner sees the accepted worker (null before a quote is
   * accepted), a worker sees the owner. Null for `SYSTEM`.
   */
  otherParty?: Maybe<ThreadParty>;
  /** The task for `TASK` threads. Null for `SYSTEM`. */
  task?: Maybe<Task>;
  /** Task title, or "Slashie" for the system thread. */
  title: Scalars['String']['output'];
  /** Items visible to the viewer, not made by the viewer, newer than their last read. */
  unreadCount: Scalars['Int']['output'];
  updatedAt: Scalars['DateTime']['output'];
};

export type ThreadAttention = {
  /** Live pending quotes when `kind` is `COMPARE_QUOTES`. Null otherwise. */
  count?: Maybe<Scalars['Int']['output']>;
  kind: ThreadAttentionKind;
};

/** Why a thread is waiting on the viewer. Matches My tasks' Needs you list. */
export enum ThreadAttentionKind {
  AnswerCancel = 'ANSWER_CANCEL',
  AnswerFailed = 'ANSWER_FAILED',
  AnswerReschedule = 'ANSWER_RESCHEDULE',
  CompareQuotes = 'COMPARE_QUOTES',
  ConfirmDone = 'CONFIRM_DONE',
  Conflict = 'CONFLICT',
  /** The viewer (the worker) has an unpaid invoice the customer disputed. */
  InvoiceDisputed = 'INVOICE_DISPUTED',
  /**
   * Retired with Done and Failed (BE-155): `MARK_DONE`, `CONFIRM_DONE`,
   * `ANSWER_FAILED` and `CONFLICT` are never returned.
   */
  MarkDone = 'MARK_DONE',
  /**
   * The viewer (the worker) sent an invoice that is not paid yet: mark it paid
   * once they have been paid.
   */
  MarkInvoicePaid = 'MARK_INVOICE_PAID',
  /**
   * The viewer (the customer) has an invoice to pay: sent, not paid and not
   * disputed.
   */
  PayInvoice = 'PAY_INVOICE',
  /**
   * The viewer (a worker) was asked to quote on this OPEN task and has not
   * quoted or chosen "Not for me". Never for the owner.
   */
  QuoteInvitation = 'QUOTE_INVITATION',
  /**
   * The viewer (the booked worker) can send their invoice: the booked start has
   * passed and none is sent.
   */
  SendInvoice = 'SEND_INVOICE'
}

/**
 * The worker an invitation to quote went to, as the customer's card in Messages
 * shows them (BE-151): public details only, the same as their public profile. A
 * deleted account shows as `name: "Deleted user"` with `deleted: true`, no
 * avatar, no rating and no Pro.
 */
export type ThreadInvitedWorker = {
  avatarUrl?: Maybe<Scalars['String']['output']>;
  deleted: Scalars['Boolean']['output'];
  /**
   * Has Slashie Pro now: the Pro badge, by the same rule as `Worker.hasPro`
   * (from what is stored, never asks Stripe).
   */
  hasPro: Scalars['Boolean']['output'];
  name: Scalars['String']['output'];
  /**
   * Unlocked reviews about this person, the same summary as the public profile.
   * `average` stays null until `count` is at least 3.
   */
  ratingSummary: WorkerRatingSummary;
  userId: Scalars['ID']['output'];
};

export type ThreadItem = {
  /** Message author or flash actor. Null for system flashes. */
  author?: Maybe<ThreadParty>;
  /** Message text, or the flash body. */
  body: Scalars['String']['output'];
  createdAt: Scalars['DateTime']['output'];
  /** Set on flashes only. */
  flashKind?: Maybe<FlashKind>;
  id: Scalars['ID']['output'];
  imageUrl?: Maybe<Scalars['String']['output']>;
  /**
   * The worker a `QUOTE_INVITED` flash asked to quote (BE-151), for the card
   * under it. The item is only ever read by the customer who asked and that
   * worker. Null on every other item.
   */
  invitedWorker?: Maybe<ThreadInvitedWorker>;
  /** The viewer wrote the message or raised the flash. */
  isMine: Scalars['Boolean']['output'];
  orderId?: Maybe<Scalars['ID']['output']>;
  /**
   * The quote a quote flash is about (`QUOTE_RECEIVED`, `QUOTE_ACCEPTED`,
   * `QUOTE_WITHDRAWN`, and the worker's `TASK_CANCELLED` / `TASK_REOPENED`):
   * price, message, slots, worker and its current `status`, read live. Only
   * for the task owner and the quoting worker; null otherwise and for other
   * flashes. The owner can accept a PENDING quote straight from the thread with
   * `acceptQuote` (pick a `proposedSlots` id). Every outcome flash carries the
   * same quote, so a normalised client cache updates the original flash's
   * status when the outcome arrives on `threadItemAdded`. Accepting one quote
   * leaves the others PENDING; `Thread.task.bookingStatus` says the task is
   * booked.
   */
  quote?: Maybe<Quote>;
  quoteId?: Maybe<Scalars['ID']['output']>;
  taskId?: Maybe<Scalars['ID']['output']>;
  threadId: Scalars['ID']['output'];
  /** Flash title. Null on messages. */
  title?: Maybe<Scalars['String']['output']>;
  type: ThreadItemType;
};

export enum ThreadItemType {
  /**
   * Event card (quote, booking, reschedule, completion, review prompt, announcement).
   * Push text is exactly the flash `title` and `body`.
   */
  Flash = 'FLASH',
  /** Chat text between the task owner and the accepted worker. */
  Message = 'MESSAGE'
}

/**
 * `TASK`: one thread per task, shared by the task owner and every worker who
 * quoted. `SYSTEM`: one Slashie thread per user (admin announcements).
 */
export enum ThreadKind {
  System = 'SYSTEM',
  Task = 'TASK'
}

/**
 * A person shown in Messages. A deleted account shows as `name: "Deleted user"`
 * with `deleted: true` and no avatar.
 */
export type ThreadParty = {
  avatarUrl?: Maybe<Scalars['String']['output']>;
  /** Completed bookings this person did as the worker. 0 when the account is deleted. */
  completedJobsCount: Scalars['Int']['output'];
  deleted: Scalars['Boolean']['output'];
  /** Completed bookings this person posted. 0 when the account is deleted. */
  hostedCompletedCount: Scalars['Int']['output'];
  /**
   * The public tick (`worker.isVerified`), for the worker in this conversation
   * (BE-169). True only on `Thread.otherParty` when that person is the worker
   * and is verified. False for the customer, for a deleted account, and on a
   * message's author.
   */
  isVerified: Scalars['Boolean']['output'];
  name: Scalars['String']['output'];
  /**
   * Unlocked reviews about this person, the same summary as the public profile.
   * `average` stays null until `count` is at least 3. A deleted account is
   * `{ average: null, count: 0 }`.
   */
  ratingSummary: WorkerRatingSummary;
  userId: Scalars['ID']['output'];
};

/** An exact booking window. `end` is null when only a start was given. */
export type TimeSlot = {
  end?: Maybe<Scalars['DateTime']['output']>;
  id: Scalars['ID']['output'];
  start: Scalars['DateTime']['output'];
};

/**
 * Exact start plus an optional `end` or `durationMinutes` (15 to 1440), not both.
 * Must start in the future and within a year. Times are instants (stored UTC);
 * Europe/London is the display zone.
 */
export type TimeSlotInput = {
  durationMinutes?: InputMaybe<Scalars['Int']['input']>;
  end?: InputMaybe<Scalars['DateTime']['input']>;
  start: Scalars['DateTime']['input'];
};

export type UpdateMyProfileInput = {
  /** Worker bio (persisted on the canonical worker document). */
  bio?: InputMaybe<Scalars['String']['input']>;
  /**
   * Empty string clears the number (and its verification). Changing a verified
   * number throws `PHONE_CHANGE_REQUIRES_VERIFICATION`: use
   * `sendPhoneVerification` + `verifyPhone` instead. An unverified number can be
   * changed here. Taken by another account: `EMAIL_OR_PHONE_IN_USE`.
   */
  contactNumber?: InputMaybe<Scalars['String']['input']>;
  /** Date of birth (private). Must meet the minimum worker age. */
  dateOfBirth?: InputMaybe<Scalars['DateTime']['input']>;
  defaultPreferredContactMethod?: InputMaybe<TaskContactMethod>;
  name?: InputMaybe<Scalars['String']['input']>;
};

export type UpdateMySettingsInput = {
  acceptsQuoteInvitations?: InputMaybe<Scalars['Boolean']['input']>;
  hideTaskPostingNotice?: InputMaybe<Scalars['Boolean']['input']>;
  isProfilePrivate?: InputMaybe<Scalars['Boolean']['input']>;
  language?: InputMaybe<UserLanguage>;
  marketingEmails?: InputMaybe<Scalars['Boolean']['input']>;
};

export type UpdateReviewInput = {
  /** Pass null to clear the comment. Omit to leave it unchanged. */
  comment?: InputMaybe<Scalars['String']['input']>;
  stars?: InputMaybe<Scalars['Int']['input']>;
};

/**
 * Partial amendments to an existing task. Every field is optional; only provided
 * fields are changed. Editable only by the poster while the task is still
 * `OPEN`/`DRAFT`.
 */
export type UpdateTaskInput = {
  /**
   * A new price. Pass null to open the budget (workers quote their own price);
   * leave it out to keep the current one (BE-139).
   */
  budget?: InputMaybe<TaskBudgetInput>;
  /** Replaces all categories. Same rules as `CreateTaskInput.categories`. */
  categories?: InputMaybe<Array<Scalars['String']['input']>>;
  /** Date and time preference (before/flexible/exact). Pass null to clear. */
  datetime?: InputMaybe<TaskDateTimeInput>;
  /**
   * Detailed description of the job. An empty string clears it (BE-153).
   * Cleaned on save: see `Task.description`.
   */
  description?: InputMaybe<Scalars['String']['input']>;
  /**
   * Add or remove the urgent mark (BE-149). Adding it needs Slashie Pro
   * (`PRO_REQUIRED`); removing it always works. Leave it out to keep it.
   */
  isUrgent?: InputMaybe<Scalars['Boolean']['input']>;
  /** Map-derived coordinates and place name for search. */
  location?: InputMaybe<TaskLocationInput>;
  /**
   * One method, from apps released before `paymentMethods`: it replaces the
   * whole list. Ignored when `paymentMethods` is sent.
   */
  paymentMethod?: InputMaybe<TaskPaymentMethod>;
  /**
   * Replaces the payment methods the poster accepts (BE-148): at least one
   * (`PAYMENT_METHOD_REQUIRED` for an empty list). Leave it out to keep them.
   */
  paymentMethods?: InputMaybe<Array<TaskPaymentMethod>>;
  /** Which profile contact channel may be shared with workers (re-snapshotted from profile). */
  preferredContactMethod?: InputMaybe<TaskContactMethod>;
  /** Short title for the task. */
  title?: InputMaybe<Scalars['String']['input']>;
};

/** The finished-profile editor. Same fields the Account profile form saves. */
export type UpdateWorkerProfileInput = {
  bio: Scalars['String']['input'];
  legalName: Scalars['String']['input'];
  location: LocationInput;
  portfolioUrls: Array<Scalars['String']['input']>;
  primaryCategory: WorkerPrimaryCategory;
  qualifications: Array<Scalars['String']['input']>;
  skills: Array<Scalars['String']['input']>;
  tagline: Scalars['String']['input'];
  travelRadiusMiles?: InputMaybe<Scalars['Float']['input']>;
  yearsExperience: Scalars['Int']['input'];
};

export type User = {
  /**
   * When they confirmed they are 18 or over at sign-up (the same line as the
   * Terms). Owner and admins only, as `termsAcceptedAt`.
   */
  ageConfirmedAt?: Maybe<Scalars['DateTime']['output']>;
  /**
   * Address on the linked Apple account, including a Hide My Email relay. This
   * is only the mapping for that login. It is not `email`, and it does not have
   * to match `email`. Null when Apple is not linked. Owner (`me`) and admin only.
   */
  appleLoginEmail?: Maybe<Scalars['String']['output']>;
  createdAt: Scalars['DateTime']['output'];
  /**
   * True once the account has been deleted (anonymised on day 30). The profile
   * then shows as "Deleted user" with no avatar: don't link to it. False while a
   * deletion is only scheduled.
   */
  deleted: Scalars['Boolean']['output'];
  /**
   * Why `requestAccountDeletion` would refuse, before the dialog. Empty when
   * nothing blocks it. Re-auth is still required at the mutation. Owner only
   * (`me`); empty for every other viewer.
   */
  deletionBlockers: Array<AccountDeletionBlocker>;
  /**
   * Set while the owner's account deletion is pending: the account is disabled
   * and will be anonymised at this time unless `restoreAccount` is called. Every
   * `@auth` action except `Query.me` and `restoreAccount` returns
   * `ACCOUNT_DELETION_SCHEDULED`. Owner and admin only.
   */
  deletionScheduledFor?: Maybe<Scalars['DateTime']['output']>;
  /**
   * When true, `@auth` actions are rejected with `ACCOUNT_DISABLED` except
   * `Query.me` (so clients can show a suspended state). Password and Google
   * login still succeed and return this flag. Password reset stays blocked.
   * Set by ops via `adminSetUserDisabled`.
   */
  disabled: Scalars['Boolean']['output'];
  /**
   * The real address for the account owner (`me`), admins, and the accepted
   * worker reading `Task.poster`. An empty string for every other viewer,
   * including the task owner reading `Quote.worker`.
   */
  email: Scalars['String']['output'];
  /** Whether this account's email address has been verified (`emailVerifiedAt` is set). */
  emailVerified: Scalars['Boolean']['output'];
  /** When the email was verified. Null until verified. */
  emailVerifiedAt?: Maybe<Scalars['DateTime']['output']>;
  /**
   * `PASSWORD` when a password is set, `GOOGLE` / `APPLE` when that account is linked.
   * Owner (`me`) and admin only; empty for every other viewer.
   */
  enabledLoginMethods: Array<LoginMethod>;
  /**
   * Address on the linked Google account. This is only the mapping for that
   * login. It is not `email`, and it does not have to match `email`. Null when
   * Google is not linked. Owner (`me`) and admin only.
   */
  googleLoginEmail?: Maybe<Scalars['String']['output']>;
  /**
   * Public trust signal for every viewer: orders with status `COMPLETED` where
   * this account is the customer. Same number as
   * `taskAchievements.customer.hostedCompletedCount`. 0 for deleted accounts.
   */
  hostedCompletedCount: Scalars['Int']['output'];
  /**
   * Distinct category strings on this user's My Tasks hub: tasks they posted,
   * plus tasks they still have a product-visible quote on. Unfiltered, so category
   * chips stay stable while search, owner, and section filters change.
   * Owner-only (`me`); empty for other viewers. Case-insensitive unique, sorted.
   */
  hubTaskCategories: Array<Scalars['String']['output']>;
  id: Scalars['ID']['output'];
  /**
   * Slashie Pro and quote usage for this account (BE-145): Pro belongs to the
   * account, not the worker profile, so a customer has one too. Checked against
   * Stripe. Owner (`me`) and admin only; null for every other viewer, and
   * nothing is read for them. `worker.membership` reads the same.
   *
   * For now only a worker who has finished setup may subscribe: for anyone else
   * `canUpgrade` and `canStartTrial` are false (customers get Pro features
   * later). Quote counts are for quotes sent as a worker.
   */
  membership?: Maybe<WorkerMembership>;
  /** Orders where this user is customer or worker. */
  orders: Array<Order>;
  /**
   * New email waiting for its verify link (`requestEmailChange`). `email` stays
   * live until then. Owner only (`me`); null for everyone else.
   */
  pendingEmail?: Maybe<Scalars['String']['output']>;
  /**
   * New phone (E.164) waiting for its SMS code (`sendPhoneVerification`). The
   * saved number stays live until `verifyPhone`. Owner only (`me`).
   */
  pendingPhone?: Maybe<Scalars['String']['output']>;
  /** Whether this account's phone number is verified (Twilio Verify; `phoneVerifiedAt` is set). */
  phoneVerified: Scalars['Boolean']['output'];
  /** When the phone was verified. Null until verified. */
  phoneVerifiedAt?: Maybe<Scalars['DateTime']['output']>;
  profile: Profile;
  /**
   * Tasks this user has quoted on (any quote status). Owner-only (`me`); empty for other viewers.
   * Prefer over nested `worker.quotedTasks` when `me.worker` may be null.
   */
  quotedTasks: Array<Task>;
  /**
   * Workers this account saved, newest first. Owner-only (`me`); empty for every
   * other viewer. A worker who is no longer public is left out.
   */
  savedWorkers: Array<Worker>;
  /**
   * Owner (`me`) and admin only. Every other viewer gets the default shell
   * (`isProfilePrivate: true`, `marketingEmails: false`,
   * `hideTaskPostingNotice: false`, `acceptsQuoteInvitations: true`, default language).
   */
  settings: UserSettings;
  /**
   * My Tasks achievements for the authenticated owner (`me`).
   *
   * Two panels: work this account did as a worker, and tasks this account hosted
   * as a customer. An order is counted in only one panel for a given role, so a
   * dual-role account is not summed twice inside either panel.
   *
   * Money fields are agreed quote amounts on `COMPLETED` orders (off-platform
   * settlement between customer and worker). Subscription charges are not
   * included. Empty shell for every other viewer.
   */
  taskAchievements: MyTasksAchievements;
  /**
   * Every task the user posted, in any status (drafts, cancelled and suspended
   * included). Only the user themself and ops get the list: for anyone else,
   * signed in or not, it is empty. A person's open tasks are on
   * `PublicUser.openTasks`.
   */
  tasksPosted: Array<Task>;
  /**
   * When this person agreed to the Terms and Privacy Policy at sign-up (BE-128).
   * Owner (`me`) and admins only; null for everyone else, and for accounts made
   * before BE-128 or by an app that did not send `consent`.
   */
  termsAcceptedAt?: Maybe<Scalars['DateTime']['output']>;
  /**
   * The Terms they agreed to: the Terms page's Last updated date, `YYYY-MM-DD`.
   * Owner and admins only, as `termsAcceptedAt`.
   */
  termsVersion?: Maybe<Scalars['String']['output']>;
  /**
   * Messages inbox: task threads and the Slashie system thread this user takes
   * part in, most recently active first. Owner-only (`me`); empty for other viewers.
   */
  threads: Array<Thread>;
  /** Unread items across all threads (the Messages badge). Owner-only (`me`); 0 for others. */
  unreadMessageCount: Scalars['Int']['output'];
  /**
   * The user's worker profile. Null for other viewers until worker setup is
   * complete, as in the directory and `PublicUser.worker`; the user themself
   * and admins also see a profile still in setup.
   */
  worker?: Maybe<Worker>;
  /**
   * True when the user satisfies worker-eligibility requirements. Only meaningful
   * for the authenticated owner (`me`); false for other viewers.
   */
  workerEligibility: Scalars['Boolean']['output'];
};


export type UserOrdersArgs = {
  filter?: InputMaybe<MyOrdersFilter>;
};


export type UserQuotedTasksArgs = {
  filter?: InputMaybe<TaskFilter>;
  sort?: InputMaybe<TaskSort>;
};


export type UserTasksPostedArgs = {
  filter?: InputMaybe<TaskFilter>;
  sort?: InputMaybe<TaskSort>;
};

export enum UserLanguage {
  En = 'EN',
  ZhTw = 'ZH_TW'
}

/** Cursor page for ops people lists (`adminUsers`). Newest first. */
export type UserPage = {
  items: Array<User>;
  /** Opaque cursor (user id) for the next page, or null when there are no more items. */
  nextCursor?: Maybe<Scalars['String']['output']>;
};

export type UserSettings = {
  /**
   * Let customers ask me to quote on their open tasks (`askWorkerToQuote`).
   * On by default, also for accounts that never set it. When off, new
   * invitations are refused; ones already sent stay.
   */
  acceptsQuoteInvitations: Scalars['Boolean']['output'];
  /**
   * Owner chose not to see the allowed-task notice on Post a task again.
   * Missing on older accounts, which still see the notice.
   */
  hideTaskPostingNotice: Scalars['Boolean']['output'];
  isProfilePrivate: Scalars['Boolean']['output'];
  language: UserLanguage;
  marketingEmails: Scalars['Boolean']['output'];
};

/** The invited worker's own view of the invitation on a task. */
export type ViewerQuoteInvitation = {
  createdAt: Scalars['DateTime']['output'];
  /** The customer's display name. */
  customerName: Scalars['String']['output'];
  /**
   * The worker chose "Not for me". The invitation still exists, but nothing
   * waits on them (`Thread.attention` is null).
   */
  dismissed: Scalars['Boolean']['output'];
};

/** Browser Push API subscription. `p256dh` and `auth` are stored but not readable. */
export type WebPushSubscription = {
  createdAt: Scalars['DateTime']['output'];
  endpoint: Scalars['String']['output'];
  id: Scalars['ID']['output'];
  updatedAt: Scalars['DateTime']['output'];
};

/** Where one verification check stands (BE-158). */
export enum WorkerCheckStatus {
  /**
   * A time-limited right to work has run out. The worker sends a new share code
   * or asks for a manual passport check.
   */
  Expired = 'EXPIRED',
  /** Checked and not passed. The worker can try again. */
  Failed = 'FAILED',
  NotStarted = 'NOT_STARTED',
  /** Sent and waiting: with the provider, or for an admin to check a share code. */
  Pending = 'PENDING',
  Verified = 'VERIFIED'
}

/**
 * A completed platform job shown on the public worker profile ("Work on
 * Slashie"). Public-safe fields only.
 */
export type WorkerCompletedJob = {
  /** Approximate area only (borough/city) — same redaction as public task views. */
  areaLabel?: Maybe<Scalars['String']['output']>;
  categories: Array<Scalars['String']['output']>;
  completedAt: Scalars['DateTime']['output'];
  /**
   * Stars from the customer's unlocked review of this job. Null until that
   * review is public (both parties submitted, or 14 days after completion)
   * or when the review is hidden.
   */
  rating?: Maybe<Scalars['Float']['output']>;
  taskId: Scalars['ID']['output'];
  title: Scalars['String']['output'];
};

export enum WorkerContactAction {
  /** No existing relationship — contact unlocks after accepting a quote on a task. */
  AcceptQuoteFirst = 'ACCEPT_QUOTE_FIRST',
  /** Contact does not apply (viewing your own profile). */
  None = 'NONE',
  /** This worker has a pending quote on the viewer's open task — see `relatedQuoteId`. */
  OpenQuote = 'OPEN_QUOTE',
  /** Viewer has an active job with this worker — contact via `relatedTaskId`. */
  OpenTask = 'OPEN_TASK',
  /** Viewer is anonymous — sign in first. */
  SignIn = 'SIGN_IN'
}

export type WorkerEarnings = {
  /** Sum of agreed prices on the worker's non-COMPLETED orders (C2C reference only, not payouts). */
  pending: Price;
};

/**
 * Filter constraints for worker directory search (`Query.workers`).
 * `search` matches worker bio/tagline/legal name and user profile name plus location label.
 * Geo filtering matches workers whose service area (preferred location + travel radius)
 * intersects the search area — either `lat`/`lng`/`radiusMiles` (point + radius; default
 * radius 25 miles, capped at 50) or `bounds` (map viewport). `bounds` wins when both are
 * set. Workers with no location set are excluded from geo-filtered results only.
 * `primaryCategory` exact-matches the worker's primary trade.
 * `minRating` is accepted and ignored. Public rating filters are not offered.
 */
export type WorkerFilter = {
  /** Map viewport bounding box. Takes precedence over `lat`/`lng`/`radiusMiles`. */
  bounds?: InputMaybe<GeoBoundsInput>;
  /** Map/search center latitude for geo filtering and distance sort. */
  lat?: InputMaybe<Scalars['Float']['input']>;
  /** Map/search center longitude for geo filtering and distance sort. */
  lng?: InputMaybe<Scalars['Float']['input']>;
  /** Case-insensitive partial match on the worker's location label (area/city). */
  location?: InputMaybe<Scalars['String']['input']>;
  /** Ignored. Slashie does not filter the directory by rating. */
  minRating?: InputMaybe<Scalars['Float']['input']>;
  /** Exact match on the worker's primary trade. */
  primaryCategory?: InputMaybe<WorkerPrimaryCategory>;
  /** Search radius in miles from the center. Defaults to 25 when `lat` and `lng` are set. */
  radiusMiles?: InputMaybe<Scalars['Float']['input']>;
  /** Case-insensitive partial match on profile name, legal name, tagline, bio, and location label. */
  search?: InputMaybe<Scalars['String']['input']>;
  /** When true, only verified workers are returned (`worker.isVerified`). */
  verifiedOnly?: InputMaybe<Scalars['Boolean']['input']>;
};

export type WorkerIdentityCheck = {
  /**
   * False until an ID provider is connected: show "coming soon" and do not call
   * `startWorkerVerificationCheck`.
   */
  providerAvailable: Scalars['Boolean']['output'];
  status: WorkerCheckStatus;
};

export type WorkerMembership = {
  /** True when the worker has a Stripe customer id and can open the billing portal. */
  canManageBilling: Scalars['Boolean']['output'];
  /**
   * True when Checkout would start the free trial: one per account, never after
   * a plan. False for an account that may not subscribe yet (see `canUpgrade`).
   */
  canStartTrial: Scalars['Boolean']['output'];
  /**
   * True when the worker can start Checkout for Slashie Pro (no unlimited access, billing configured).
   * Also true while Slashie Pro given in admin runs until a date: Checkout's first
   * charge is then on that date (BE-119).
   * For now false unless the account has a worker profile with setup finished
   * (BE-145): Pro for customers is coming later.
   */
  canUpgrade: Scalars['Boolean']['output'];
  /** True when Stripe `cancel_at_period_end` is set on the live subscription. */
  cancelAtPeriodEnd: Scalars['Boolean']['output'];
  /** When Stripe recorded the subscription cancellation, if available. */
  canceledAt?: Maybe<Scalars['DateTime']['output']>;
  currentPeriodEnd?: Maybe<Scalars['DateTime']['output']>;
  freeQuotesPerMonth: Scalars['Int']['output'];
  /** True while the worker has Slashie Pro (paid, trialing or given in admin): no limit on quotes. */
  hasPro: Scalars['Boolean']['output'];
  /**
   * The same as `hasPro`, under its old name.
   * @deprecated Use `hasPro` (BE-136).
   */
  hasUnlimitedQuotes: Scalars['Boolean']['output'];
  planName: Scalars['String']['output'];
  quotesRemainingThisMonth: Scalars['Int']['output'];
  /**
   * Distinct tasks this worker quoted in the current UTC month.
   * Withdrawn and soft-deleted quotes still count. Edits on the same task do not add another.
   */
  quotesUsedThisMonth: Scalars['Int']['output'];
  subscriptionStatus: WorkerSubscriptionStatus;
  trialEndsAt?: Maybe<Scalars['DateTime']['output']>;
};

/**
 * Primary trade / service category chosen during worker setup (`services.skills`).
 * Null until setup picks one.
 */
export enum WorkerPrimaryCategory {
  Carpentry = 'CARPENTRY',
  Cleaning = 'CLEANING',
  DeliveryErrands = 'DELIVERY_ERRANDS',
  Electrical = 'ELECTRICAL',
  FurnitureAssembly = 'FURNITURE_ASSEMBLY',
  Gardening = 'GARDENING',
  Handyman = 'HANDYMAN',
  MountingInstallation = 'MOUNTING_INSTALLATION',
  Other = 'OTHER',
  Painting = 'PAINTING',
  Plumbing = 'PLUMBING',
  Removals = 'REMOVALS'
}

export enum WorkerProfileGap {
  Bio = 'BIO',
  Headline = 'HEADLINE',
  Photo = 'PHOTO',
  Portfolio = 'PORTFOLIO',
  ServiceArea = 'SERVICE_AREA',
  Skills = 'SKILLS'
}

/**
 * Viewer-specific worker profile context (`worker.viewer`). Null for anonymous
 * viewers; drives the Save / Leave a review / Contact states on the profile page.
 */
export type WorkerProfileViewer = {
  /**
   * The viewer's own OPEN, unsuspended tasks, newest first. Empty when
   * `canAskToQuote` is false.
   */
  askableTasks: Array<AskableTask>;
  /**
   * True when this signed-in viewer could ask this worker to quote at all: the
   * worker has a public profile, accepts invitations, is not the viewer and
   * there is no block either way. It does not depend on the viewer having an
   * open task: with none, clients send them to Post a task first.
   */
  canAskToQuote: Scalars['Boolean']['output'];
  /**
   * True when the viewer still has a completed job with this worker that they
   * have not reviewed. False once every finished job is reviewed. There is no
   * separate deadline for a first review; the 48-hour window only limits edits.
   */
  canLeaveReview: Scalars['Boolean']['output'];
  contactAction: WorkerContactAction;
  isSaved: Scalars['Boolean']['output'];
  relatedQuoteId?: Maybe<Scalars['ID']['output']>;
  relatedTaskId?: Maybe<Scalars['ID']['output']>;
  /** Newest unreviewed completed job with this worker. Null when `canLeaveReview` is false. */
  reviewOrderId?: Maybe<Scalars['ID']['output']>;
  /** Task for `reviewOrderId`. */
  reviewTaskId?: Maybe<Scalars['ID']['output']>;
};

/** A check an outside provider runs (BE-158). */
export enum WorkerProviderCheck {
  Identity = 'IDENTITY',
  RightToWorkPassport = 'RIGHT_TO_WORK_PASSPORT'
}

/** How the viewer can contact this worker from the profile page. */
export enum WorkerPublishState {
  Draft = 'DRAFT',
  Hidden = 'HIDDEN',
  Published = 'PUBLISHED'
}

/**
 * Public reviews of this worker. `count` is how many are unlocked.
 * `average` stays null until `count` is at least 3 — no partial average.
 */
export type WorkerRatingSummary = {
  average?: Maybe<Scalars['Float']['output']>;
  count: Scalars['Int']['output'];
};

export type WorkerRightToWorkCheck = {
  checkedAt?: Maybe<Scalars['DateTime']['output']>;
  /** When a time-limited right ends. Null: no time limit, or not checked yet. */
  expiresAt?: Maybe<Scalars['DateTime']['output']>;
  /** How the check `status` speaks of is done. Null: nothing sent yet. */
  method?: Maybe<RightToWorkMethod>;
  /**
   * Whether the worker can ask for a manual check of a British or Irish passport
   * now (`requestWorkerManualRightToWorkCheck`, BE-179). While false, clients
   * offer the share code only. A check through a provider is
   * `workerVerificationSettings.passportProviderAvailable`.
   */
  passportAvailable: Scalars['Boolean']['output'];
  /**
   * What is waiting to be checked now (BE-174): a first check, or one that
   * renews a right that still stands (`renewalPending`). Null: nothing is
   * waiting.
   */
  pendingMethod?: Maybe<RightToWorkMethod>;
  /** From this date the worker is asked for a new check. */
  recheckAt?: Maybe<Scalars['DateTime']['output']>;
  /**
   * True from `recheckAt` until a new check is done. Still verified until
   * `expiresAt`.
   */
  recheckDue: Scalars['Boolean']['output'];
  /**
   * A new share code was sent, or a manual check asked for, for the recheck and
   * is waiting. `pendingMethod` says which.
   */
  renewalPending: Scalars['Boolean']['output'];
  /** The code sent for the recheck. Null for a manual check. */
  renewalShareCode?: Maybe<Scalars['String']['output']>;
  /** The share code the worker sent, so they can see and correct it. */
  shareCode?: Maybe<Scalars['String']['output']>;
  status: WorkerCheckStatus;
  submittedAt?: Maybe<Scalars['DateTime']['output']>;
};

export type WorkerSetupProgress = {
  /** Sub-step ids the worker has completed via `saveWorkerSetupStep`. */
  completedSubSteps: Array<Scalars['String']['output']>;
  /** Active sub-step id, e.g. `profile.details`. */
  currentSubStep: Scalars['String']['output'];
  /** True when setup is finished (`review.submit` saved successfully). */
  isComplete: Scalars['Boolean']['output'];
};

/**
 * Sort order for `Query.workers`. Supplied as a sibling argument to `filter`.
 * Default when omitted: `NAME` `ASC`.
 */
export type WorkerSort = {
  direction: SortDirection;
  field: WorkerSortField;
};

export enum WorkerSortField {
  /**
   * Sort by distance from `filter.lat` / `filter.lng` (or the centre of `filter.bounds`).
   * Requires a geo filter; otherwise falls back to name order.
   */
  Distance = 'DISTANCE',
  /** Sort alphabetically by display name (legal name, then linked user profile name). */
  Name = 'NAME',
  /** Accepted and ignored. Falls back to name order. No public sort-by-rating. */
  Rating = 'RATING'
}

export enum WorkerSubscriptionStatus {
  /** Stripe `active` — paying subscriber with unlimited quotes. */
  Active = 'ACTIVE',
  /** Stripe `canceled` — subscription ended; free tier applies. */
  Canceled = 'CANCELED',
  /** Stripe `incomplete` — Checkout started but not completed. */
  Incomplete = 'INCOMPLETE',
  /** Stripe `incomplete_expired` — Checkout session expired. */
  IncompleteExpired = 'INCOMPLETE_EXPIRED',
  /** No live subscription — free tier quote limits apply. */
  None = 'NONE',
  /** Stripe `past_due` — payment failed; quotes blocked until resolved. */
  PastDue = 'PAST_DUE',
  /** Stripe `paused` — subscription paused (if enabled on account). */
  Paused = 'PAUSED',
  /** Stripe `trialing` — unlimited quotes during trial. */
  Trialing = 'TRIALING',
  /** Stripe `unpaid` — invoice unpaid; quotes blocked. */
  Unpaid = 'UNPAID'
}

/**
 * Worker-side My Tasks achievements. Counts and agreed totals use orders where
 * this account is the worker and status is `COMPLETED`. Canceled and any
 * non-completed status (including a future disputed status) are excluded.
 */
export type WorkerTaskAchievements = {
  /**
   * Accepted quote amounts on `COMPLETED` worker orders, grouped by currency.
   * Off-platform amounts agreed with the customer. Subscription charges are not included.
   */
  agreedTotalsOnCompletedJobs: Array<Price>;
  /** Category mix of those `COMPLETED` worker orders (snapshot category). */
  categoryMix: Array<TaskAchievementCategoryShare>;
  /** Orders with status `COMPLETED` where this account is the worker. */
  completedJobsCount: Scalars['Int']['output'];
  /**
   * Free-tier cap for `quotesThisMonth` (3 per UTC month). Stays 3 when the
   * worker has unlimited quotes; clients should read `hasPro`.
   */
  freeQuotesPerMonth: Scalars['Int']['output'];
  /**
   * True when this account has any quote or any order as the worker.
   * False when there is no worker-side history, even if a worker profile exists.
   */
  hasActivity: Scalars['Boolean']['output'];
  /**
   * True when the stored membership currently allows unlimited quotes (Slashie Pro).
   * This is not a money amount and is not added into agreed totals.
   */
  hasPro: Scalars['Boolean']['output'];
  /**
   * The same as `hasPro`, under its old name.
   * @deprecated Use `hasPro` (BE-136).
   */
  hasUnlimitedQuotes: Scalars['Boolean']['output'];
  /** Most common area on those `COMPLETED` worker orders. Null when none have a place label. */
  mostWorkedLocation?: Maybe<TaskAchievementLocationStat>;
  /**
   * Distinct tasks with a non-EXPIRED quote created in the current UTC month.
   * Same allowance rule as worker membership. Edits on one task count once.
   */
  quotesThisMonth: Scalars['Int']['output'];
  /**
   * Consecutive UTC weeks (Monday 00:00 start), ending this week, that each
   * contain at least one `COMPLETED` worker order. Zero when this week has none.
   */
  streakWeeks: Scalars['Int']['output'];
};

/** Which tax reference a worker gave (BE-159). One is enough. */
export enum WorkerTaxDetailsKind {
  /** National Insurance number, e.g. `QQ 12 34 56 C`. */
  NiNumber = 'NI_NUMBER',
  /** Unique Taxpayer Reference: ten digits. */
  Utr = 'UTR'
}

/**
 * What a worker reads back about their tax details (BE-159). The number is
 * stored encrypted and is never returned.
 */
export type WorkerTaxDetailsStatus = {
  /** True when a number is on file and the account has a date of birth. */
  complete: Scalars['Boolean']['output'];
  /** Whether the account has a date of birth (saved in worker setup). */
  dateOfBirthOnFile: Scalars['Boolean']['output'];
  /** Which kind is on file. Null when none. */
  kind?: Maybe<WorkerTaxDetailsKind>;
  submittedAt?: Maybe<Scalars['DateTime']['output']>;
};

export type WorkerVerification = {
  /** Every check that counts is passed: nothing is in `missing`. */
  complete: Scalars['Boolean']['output'];
  /**
   * Whether quoting and booking need these checks now. While false, nothing is
   * blocked and the screens are for getting ready.
   */
  gateEnabled: Scalars['Boolean']['output'];
  identity: WorkerIdentityCheck;
  /**
   * The checks still to pass, in order. `IDENTITY` counts only once an ID
   * provider is connected (BE-174), the same rule as `worker.isVerified`.
   */
  missing: Array<WorkerVerificationCheck>;
  rightToWork: WorkerRightToWorkCheck;
  /**
   * Whether this server can store a share code and tax details (its encryption
   * key is set). While false, `submitWorkerRightToWorkShareCode` and
   * `setWorkerTaxDetails` are refused, so clients do not show those steps
   * unless `gateEnabled` is true. A manual passport check stores nothing secret
   * and does not need it.
   */
  storageAvailable: Scalars['Boolean']['output'];
  taxDetails: WorkerTaxDetailsStatus;
};

export enum WorkerVerificationCheck {
  Identity = 'IDENTITY',
  RightToWork = 'RIGHT_TO_WORK',
  TaxDetails = 'TAX_DETAILS'
}

/** Where to send the worker to do a provider check. */
export type WorkerVerificationSession = {
  clientToken?: Maybe<Scalars['String']['output']>;
  provider: Scalars['String']['output'];
  url?: Maybe<Scalars['String']['output']>;
};

/** Server settings for worker verification. No personal data. */
export type WorkerVerificationSettings = {
  /** Whether quoting and booking need the checks now. */
  gateEnabled: Scalars['Boolean']['output'];
  identityProviderAvailable: Scalars['Boolean']['output'];
  passportProviderAvailable: Scalars['Boolean']['output'];
  /**
   * Whether a share code and tax details can be saved (the encryption key is
   * set). Clients show the verification steps when this or `gateEnabled` is true.
   */
  storageAvailable: Scalars['Boolean']['output'];
};

export type Worker = {
  /**
   * Slashie Pro (unlimited quotes) given by Slashie in admin (BE-117), or null.
   * Admin only.
   */
  adminPro?: Maybe<AdminPro>;
  /**
   * The quotes this worker has sent, newest first, for the admin panel (BE-174).
   * Withdrawn and closed ones are included; older versions that a newer quote
   * on the same task replaced are not. `first` is clamped to 1–100. Admin only.
   */
  adminQuotes: Array<Quote>;
  /**
   * The same as `adminPro`, under its old name.
   * @deprecated Use `adminPro` (BE-136).
   */
  adminUnlimited?: Maybe<AdminUnlimited>;
  bio?: Maybe<Scalars['String']['output']>;
  /**
   * Completed platform jobs, newest first. `first` limits the page (at most 100).
   * Omit it to return every row. Jobs on a suspended task are left out while it
   * is suspended.
   */
  completedJobs: Array<WorkerCompletedJob>;
  /**
   * Completed platform jobs, including rows past `first` and jobs on suspended
   * tasks (which `completedJobs` leaves out).
   */
  completedJobsCount: Scalars['Int']['output'];
  /** Reference earnings summary (not payouts). Viewer must be the worker. */
  earnings: WorkerEarnings;
  /**
   * Public trust signal from the linked user account (Trust & verification card).
   * Mirrors the user's `emailVerified` flag. Boolean only — never exposes the
   * email address itself.
   */
  emailVerified: Scalars['Boolean']['output'];
  /**
   * Whether the worker has Slashie Pro now (BE-137): for a Pro badge on their
   * profile and Find workers cards. Anyone can read it. Same rule as `title`,
   * from what is stored (never asks Stripe): on during a trial, an active plan, a
   * plan ending at the period end, or Pro given by Slashie; off while a payment
   * is failing, paused, unfinished or ended. The rest of the plan stays in
   * `membership`, for the worker and ops only (BE-118).
   */
  hasPro: Scalars['Boolean']['output'];
  /**
   * True when this finished profile is hidden from other people because checks
   * are missing (BE-168): the verification gate is on, setup is finished and
   * the worker is not verified. `publishState` does not change for this, so
   * the worker's own screens read both. For the worker only: false for anyone
   * else, and always false while the gate is off.
   */
  hiddenForVerification: Scalars['Boolean']['output'];
  id: Scalars['ID']['output'];
  /**
   * Identity verification progress (Trust & verification card). Distinguishes
   * "not started" from "in review" so the FE can render each state.
   */
  identityVerification: IdentityVerificationStatus;
  /**
   * The public tick (BE-163): right to work passed and not run out, and tax
   * details on file. The ID check joins the rule once an ID provider is
   * connected. Once the verification gate is on, only verified workers are
   * public, so other people only ever see true.
   */
  isVerified: Scalars['Boolean']['output'];
  /**
   * Worker's legal name. The worker themself and the admin dossier (which reads
   * this profile as self). Everyone else gets null.
   */
  legalName?: Maybe<Scalars['String']['output']>;
  /** Base town (stored town-only). Same value as `preferredLocation.name`. */
  locationAddress?: Maybe<Scalars['String']['output']>;
  /** Exact for the worker; the public point for everyone else. */
  locationLat?: Maybe<Scalars['Float']['output']>;
  /** Exact for the worker; the public point for everyone else. */
  locationLng?: Maybe<Scalars['Float']['output']>;
  /** When the worker joined Slashie (linked user's registration date). */
  memberSince?: Maybe<Scalars['DateTime']['output']>;
  /**
   * Platform subscription plan and quote usage, checked against Stripe. Only the
   * worker themself (`me.worker`) and ops can read it: `FORBIDDEN` for anyone
   * else, signed in or not. Slashie Pro belongs to the account (BE-145): this is
   * the same as `me.membership`.
   */
  membership: WorkerMembership;
  /**
   * Public trust signal from the linked user account (Trust & verification card).
   * True only when the user's phone number is actually verified via Twilio
   * Verify approval (`phoneVerified` + `phoneVerifiedAt` + a saved phone number).
   */
  phoneVerified: Scalars['Boolean']['output'];
  /**
   * Photos of the worker's work (setup step `verify.portfolio`), uploaded with
   * `finalizePortfolioImage` and served from our own storage. A link to another
   * host can no longer be saved (BE-126); one left from before is returned to
   * the worker themself and ops only, never to other people (BE-120).
   */
  portfolioUrls: Array<Scalars['String']['output']>;
  /**
   * Base location. `name` is the town. The worker gets the exact point and
   * `address`; everyone else gets a fixed public point up to about 250 m away and
   * no `address`. Geo search matches on the public point.
   */
  preferredLocation: Location;
  /**
   * How the worker prefers to be paid (BE-155): any of Cash, Bank transfer and
   * Pay by card, in that order. Each new invoice starts with them. The worker
   * only; empty for everyone else, and until they choose. No bank details are
   * stored.
   */
  preferredPaymentMethods: Array<TaskPaymentMethod>;
  /** Primary trade chosen at setup (`services.skills`). Null until chosen. */
  primaryCategory?: Maybe<WorkerPrimaryCategory>;
  profile: Profile;
  /**
   * What the profile could still add, using the same floors as the edit form
   * (headline 10, bio 80, 3 skills; a CJK character counts as two). Portfolio
   * last. Empty when nothing is missing.
   */
  profileGaps: Array<WorkerProfileGap>;
  /**
   * Draft until setup is finished. Hidden when the account profile is private.
   * Published otherwise. Same order as the Profile page.
   */
  publishState: WorkerPublishState;
  /**
   * Qualifications and certifications (setup step `services.experience`), e.g.
   * "City & Guilds", "NICEIC", "Gas Safe". Public labels only — no documents.
   */
  qualifications: Array<Scalars['String']['output']>;
  /** Tasks this worker has quoted on (viewer must be the worker). */
  quotedTasks: Array<Task>;
  /**
   * Number of quotes this worker has sent (withdrawn quotes excluded). Public
   * "At a glance" stat.
   */
  quotesSentCount: Scalars['Int']['output'];
  ratingSummary: WorkerRatingSummary;
  /**
   * Publicly unlocked reviews of this worker, newest first. Hidden reviews are
   * omitted. This list is not sortable by rating.
   */
  reviews: Array<Review>;
  /**
   * How far the worker travels from their preferred location. Drives geo search
   * intersection (`Query.workers` `filter.lat/lng/radiusMiles` or `filter.bounds`).
   */
  serviceArea: ServiceArea;
  /**
   * Public display label for the service area, e.g. "Camden & Islington (~5 miles)".
   * Uses the stored service-area label, falling back to the area display name plus
   * travel radius. Never a street address.
   */
  serviceAreaLabel?: Maybe<Scalars['String']['output']>;
  /** Multi-step onboarding progress. Owner-only (`me.worker`); null for other viewers. */
  setupProgress?: Maybe<WorkerSetupProgress>;
  /**
   * Additional free-text skills/tags (setup step `services.skills`). Distinct
   * from `primaryCategory`.
   */
  skills: Array<Scalars['String']['output']>;
  tagline?: Maybe<Scalars['String']['output']>;
  /**
   * Tax details on file (BE-159), for the worker only; null for anyone else.
   * Says whether they are complete and which kind was given. The number itself
   * is never sent.
   */
  taxDetails?: Maybe<WorkerTaxDetailsStatus>;
  /**
   * The title the worker picked (BE-130, a Slashie Pro feature): one of
   * the setup trades, shown in the viewer's language on their profile (in place
   * of "Worker") and on Find workers and quote cards. Null unless they have
   * Slashie Pro now (a choice kept from an earlier membership stays hidden); then
   * clients show "Worker" where a role label shows, and nothing elsewhere.
   */
  title?: Maybe<WorkerPrimaryCategory>;
  /**
   * The title the worker saved, whatever their membership. The worker only;
   * null for everyone else. For the profile editor, which shows it locked
   * after Slashie Pro ends.
   */
  titleChoice?: Maybe<WorkerPrimaryCategory>;
  /** How far the worker is willing to travel from their base location, in miles. */
  travelRadiusMiles?: Maybe<Scalars['Float']['output']>;
  user: User;
  userId: Scalars['ID']['output'];
  /**
   * The checks a worker passes before they can quote or be booked (BE-158):
   * ID, right to work and tax details. For the worker only; null for anyone
   * else. Never on the public profile.
   */
  verification?: Maybe<WorkerVerification>;
  /** Viewer-specific context (save / review / contact states). Null when anonymous. */
  viewer?: Maybe<WorkerProfileViewer>;
  yearsExperience?: Maybe<Scalars['Int']['output']>;
};


export type WorkerAdminQuotesArgs = {
  first?: InputMaybe<Scalars['Int']['input']>;
};


export type WorkerCompletedJobsArgs = {
  first?: InputMaybe<Scalars['Int']['input']>;
};


export type WorkerQuotedTasksArgs = {
  filter?: InputMaybe<TaskFilter>;
  sort?: InputMaybe<TaskSort>;
};

export type LoginWithGoogleMutationVariables = Exact<{
  token: Scalars['String']['input'];
}>;


export type LoginWithGoogleMutation = { loginWithMethod: { token: string, user: { id: string, email: string, emailVerified: boolean } } };

export type MeQueryVariables = Exact<{ [key: string]: never; }>;


export type MeQuery = { me: { id: string, email: string, emailVerified: boolean, profile: { name?: string | null, avatarUrl?: string | null } } };

export type UserAdminFieldsFragment = { id: string, email: string, emailVerified: boolean, phoneVerified: boolean, createdAt: any, disabled: boolean, deletionScheduledFor?: any | null, profile: { name?: string | null, contactNumber?: string | null, avatarUrl?: string | null }, worker?: { id: string, userId: string, legalName?: string | null, tagline?: string | null, bio?: string | null, primaryCategory?: WorkerPrimaryCategory | null, yearsExperience?: number | null, isVerified: boolean, identityVerification: IdentityVerificationStatus, skills: Array<string>, phoneVerified: boolean, emailVerified: boolean, memberSince?: any | null, serviceAreaLabel?: string | null, profile: { name?: string | null, avatarUrl?: string | null, contactNumber?: string | null }, ratingSummary: { average?: number | null, count: number } } | null };

export type TaskListFieldsFragment = { id: string, title: string, description: string, categories: Array<string>, status: TaskStatus, createdAt: any, views: number, paymentMethods: Array<TaskPaymentMethod>, suspension?: { bySlashie: boolean, posterSuspended: boolean } | null, datetime?: { date?: string | null, time?: string | null, type: TaskDateTimeType } | null, budget?: { amount: number, currency: Currency, unit: TaskBudgetUnit, customUnit?: string | null } | null, location: { lat?: number | null, lng?: number | null, name?: string | null, address?: string | null }, poster?: { id: string, email: string, profile: { name?: string | null, avatarUrl?: string | null } } | null };

export type WorkerAdminFieldsFragment = { id: string, userId: string, legalName?: string | null, bio?: string | null, tagline?: string | null, primaryCategory?: WorkerPrimaryCategory | null, yearsExperience?: number | null, isVerified: boolean, identityVerification: IdentityVerificationStatus, skills: Array<string>, qualifications: Array<string>, quotesSentCount: number, phoneVerified: boolean, emailVerified: boolean, memberSince?: any | null, serviceAreaLabel?: string | null, profile: { name?: string | null, avatarUrl?: string | null, contactNumber?: string | null }, user: { id: string, email: string }, preferredLocation: { name?: string | null, lat?: number | null, lng?: number | null }, serviceArea: { label?: string | null, radiusMiles?: number | null }, ratingSummary: { average?: number | null, count: number } };

export type AdminTaskDossierFieldsFragment = { task: { id: string, title: string, description: string, categories: Array<string>, status: TaskStatus, createdAt: any, views: number, paymentMethods: Array<TaskPaymentMethod>, suspension?: { bySlashie: boolean, posterSuspended: boolean } | null, datetime?: { date?: string | null, time?: string | null, type: TaskDateTimeType } | null, budget?: { amount: number, currency: Currency, unit: TaskBudgetUnit, customUnit?: string | null } | null, location: { lat?: number | null, lng?: number | null, name?: string | null, address?: string | null }, poster?: { id: string, email: string, profile: { name?: string | null, avatarUrl?: string | null } } | null }, poster?: { id: string, email: string, emailVerified: boolean, phoneVerified: boolean, createdAt: any, disabled: boolean, deletionScheduledFor?: any | null, profile: { name?: string | null, contactNumber?: string | null, avatarUrl?: string | null }, worker?: { id: string, userId: string, legalName?: string | null, tagline?: string | null, bio?: string | null, primaryCategory?: WorkerPrimaryCategory | null, yearsExperience?: number | null, isVerified: boolean, identityVerification: IdentityVerificationStatus, skills: Array<string>, phoneVerified: boolean, emailVerified: boolean, memberSince?: any | null, serviceAreaLabel?: string | null, profile: { name?: string | null, avatarUrl?: string | null, contactNumber?: string | null }, ratingSummary: { average?: number | null, count: number } } | null } | null, workers: Array<{ id: string, userId: string, legalName?: string | null, bio?: string | null, tagline?: string | null, primaryCategory?: WorkerPrimaryCategory | null, yearsExperience?: number | null, isVerified: boolean, identityVerification: IdentityVerificationStatus, skills: Array<string>, qualifications: Array<string>, quotesSentCount: number, phoneVerified: boolean, emailVerified: boolean, memberSince?: any | null, serviceAreaLabel?: string | null, profile: { name?: string | null, avatarUrl?: string | null, contactNumber?: string | null }, user: { id: string, email: string }, preferredLocation: { name?: string | null, lat?: number | null, lng?: number | null }, serviceArea: { label?: string | null, radiusMiles?: number | null }, ratingSummary: { average?: number | null, count: number } }>, quotes: Array<{ id: string, status: QuoteStatus, message?: string | null, createdAt: any, workerSuspended: boolean, price?: { amount: number, currency: Currency } | null, worker?: { id: string, email: string, profile: { name?: string | null }, worker?: { id: string, legalName?: string | null, isVerified: boolean, profile: { name?: string | null } } | null } | null }>, orders: Array<{ id: string, status: OrderStatus, createdAt: any, workerUserId: string, customerUserId: string, quoteId: string, bookedStart: any, bookedEnd?: any | null, closedAt?: any | null, agreedPrice: { amount: number, currency: Currency }, pendingRequest?: { kind: OrderRequestKind, requestedByUserId: string, requestedAt: any, proposedSlots: Array<{ start: any }> } | null, rescheduleHistory: Array<{ previousStart: any, start: any, requestedByUserId: string, confirmedAt: any }> }>, activity: Array<{ source: AdminTaskActivitySource, type: string, title?: string | null, body?: string | null, createdAt: any, actorUserId?: string | null, actorLabel?: string | null, visibleToUserIds: Array<string>, quoteId?: string | null, orderId?: string | null }> };

export type AdminTasksQueryVariables = Exact<{
  filter?: InputMaybe<AdminTaskFilter>;
  first?: InputMaybe<Scalars['Int']['input']>;
  after?: InputMaybe<Scalars['String']['input']>;
}>;


export type AdminTasksQuery = { adminTasks: { nextCursor?: string | null, items: Array<{ id: string, title: string, description: string, categories: Array<string>, status: TaskStatus, createdAt: any, views: number, paymentMethods: Array<TaskPaymentMethod>, suspension?: { bySlashie: boolean, posterSuspended: boolean } | null, datetime?: { date?: string | null, time?: string | null, type: TaskDateTimeType } | null, budget?: { amount: number, currency: Currency, unit: TaskBudgetUnit, customUnit?: string | null } | null, location: { lat?: number | null, lng?: number | null, name?: string | null, address?: string | null }, poster?: { id: string, email: string, profile: { name?: string | null, avatarUrl?: string | null } } | null }> } };

export type AdminTaskQueryVariables = Exact<{
  id: Scalars['ID']['input'];
}>;


export type AdminTaskQuery = { adminTask: { task: { id: string, title: string, description: string, categories: Array<string>, status: TaskStatus, createdAt: any, views: number, paymentMethods: Array<TaskPaymentMethod>, suspension?: { bySlashie: boolean, posterSuspended: boolean } | null, datetime?: { date?: string | null, time?: string | null, type: TaskDateTimeType } | null, budget?: { amount: number, currency: Currency, unit: TaskBudgetUnit, customUnit?: string | null } | null, location: { lat?: number | null, lng?: number | null, name?: string | null, address?: string | null }, poster?: { id: string, email: string, profile: { name?: string | null, avatarUrl?: string | null } } | null }, poster?: { id: string, email: string, emailVerified: boolean, phoneVerified: boolean, createdAt: any, disabled: boolean, deletionScheduledFor?: any | null, profile: { name?: string | null, contactNumber?: string | null, avatarUrl?: string | null }, worker?: { id: string, userId: string, legalName?: string | null, tagline?: string | null, bio?: string | null, primaryCategory?: WorkerPrimaryCategory | null, yearsExperience?: number | null, isVerified: boolean, identityVerification: IdentityVerificationStatus, skills: Array<string>, phoneVerified: boolean, emailVerified: boolean, memberSince?: any | null, serviceAreaLabel?: string | null, profile: { name?: string | null, avatarUrl?: string | null, contactNumber?: string | null }, ratingSummary: { average?: number | null, count: number } } | null } | null, workers: Array<{ id: string, userId: string, legalName?: string | null, bio?: string | null, tagline?: string | null, primaryCategory?: WorkerPrimaryCategory | null, yearsExperience?: number | null, isVerified: boolean, identityVerification: IdentityVerificationStatus, skills: Array<string>, qualifications: Array<string>, quotesSentCount: number, phoneVerified: boolean, emailVerified: boolean, memberSince?: any | null, serviceAreaLabel?: string | null, profile: { name?: string | null, avatarUrl?: string | null, contactNumber?: string | null }, user: { id: string, email: string }, preferredLocation: { name?: string | null, lat?: number | null, lng?: number | null }, serviceArea: { label?: string | null, radiusMiles?: number | null }, ratingSummary: { average?: number | null, count: number } }>, quotes: Array<{ id: string, status: QuoteStatus, message?: string | null, createdAt: any, workerSuspended: boolean, price?: { amount: number, currency: Currency } | null, worker?: { id: string, email: string, profile: { name?: string | null }, worker?: { id: string, legalName?: string | null, isVerified: boolean, profile: { name?: string | null } } | null } | null }>, orders: Array<{ id: string, status: OrderStatus, createdAt: any, workerUserId: string, customerUserId: string, quoteId: string, bookedStart: any, bookedEnd?: any | null, closedAt?: any | null, agreedPrice: { amount: number, currency: Currency }, pendingRequest?: { kind: OrderRequestKind, requestedByUserId: string, requestedAt: any, proposedSlots: Array<{ start: any }> } | null, rescheduleHistory: Array<{ previousStart: any, start: any, requestedByUserId: string, confirmedAt: any }> }>, activity: Array<{ source: AdminTaskActivitySource, type: string, title?: string | null, body?: string | null, createdAt: any, actorUserId?: string | null, actorLabel?: string | null, visibleToUserIds: Array<string>, quoteId?: string | null, orderId?: string | null }> } };

export type AdminTaskPhotosQueryVariables = Exact<{
  id: Scalars['ID']['input'];
}>;


export type AdminTaskPhotosQuery = { adminTask: { task: { id: string, images: Array<string> } } };

export type AdminFindPeopleQueryVariables = Exact<{
  search?: InputMaybe<Scalars['String']['input']>;
  id?: InputMaybe<Scalars['ID']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
}>;


export type AdminFindPeopleQuery = { adminUsers: { items: Array<{ id: string, email: string, disabled: boolean, profile: { name?: string | null }, worker?: { id: string } | null }> } };

export type AdminFindTasksQueryVariables = Exact<{
  filter?: InputMaybe<AdminTaskFilter>;
  first?: InputMaybe<Scalars['Int']['input']>;
}>;


export type AdminFindTasksQuery = { adminTasks: { items: Array<{ id: string, title: string, status: TaskStatus, categories: Array<string>, suspension?: { bySlashie: boolean, posterSuspended: boolean } | null, poster?: { id: string, profile: { name?: string | null } } | null }> } };

export type AdminUsersQueryVariables = Exact<{
  search?: InputMaybe<Scalars['String']['input']>;
  id?: InputMaybe<Scalars['ID']['input']>;
  disabled?: InputMaybe<Scalars['Boolean']['input']>;
  isWorker?: InputMaybe<Scalars['Boolean']['input']>;
  createdAfter?: InputMaybe<Scalars['DateTime']['input']>;
  createdBefore?: InputMaybe<Scalars['DateTime']['input']>;
  rightToWorkWaiting?: InputMaybe<Scalars['Boolean']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
  after?: InputMaybe<Scalars['String']['input']>;
}>;


export type AdminUsersQuery = { adminUsers: { nextCursor?: string | null, items: Array<{ id: string, email: string, emailVerified: boolean, phoneVerified: boolean, createdAt: any, disabled: boolean, deletionScheduledFor?: any | null, worker?: { id: string, userId: string, legalName?: string | null, tagline?: string | null, bio?: string | null, primaryCategory?: WorkerPrimaryCategory | null, yearsExperience?: number | null, isVerified: boolean, identityVerification: IdentityVerificationStatus, skills: Array<string>, phoneVerified: boolean, emailVerified: boolean, memberSince?: any | null, serviceAreaLabel?: string | null, verification?: { complete: boolean, rightToWork: { status: WorkerCheckStatus, method?: RightToWorkMethod | null, pendingMethod?: RightToWorkMethod | null, submittedAt?: any | null, recheckDue: boolean, renewalPending: boolean } } | null, profile: { name?: string | null, avatarUrl?: string | null, contactNumber?: string | null }, ratingSummary: { average?: number | null, count: number } } | null, profile: { name?: string | null, contactNumber?: string | null, avatarUrl?: string | null } }> } };

export type UserDetailFieldsFragment = { id: string, email: string, emailVerified: boolean, phoneVerified: boolean, createdAt: any, disabled: boolean, deletionScheduledFor?: any | null, worker?: { id: string, userId: string, legalName?: string | null, tagline?: string | null, bio?: string | null, primaryCategory?: WorkerPrimaryCategory | null, yearsExperience?: number | null, isVerified: boolean, identityVerification: IdentityVerificationStatus, skills: Array<string>, phoneVerified: boolean, emailVerified: boolean, memberSince?: any | null, serviceAreaLabel?: string | null, membership: { planName: string, subscriptionStatus: WorkerSubscriptionStatus, trialEndsAt?: any | null, currentPeriodEnd?: any | null, cancelAtPeriodEnd: boolean, hasPro: boolean, quotesUsedThisMonth: number, freeQuotesPerMonth: number }, adminPro?: { until?: any | null, grantedAt: any, grantedBy?: string | null } | null, verification?: { complete: boolean, identity: { status: WorkerCheckStatus }, rightToWork: { status: WorkerCheckStatus, method?: RightToWorkMethod | null, pendingMethod?: RightToWorkMethod | null, submittedAt?: any | null, checkedAt?: any | null, expiresAt?: any | null, recheckAt?: any | null, recheckDue: boolean, renewalPending: boolean }, taxDetails: { complete: boolean, kind?: WorkerTaxDetailsKind | null } } | null, profile: { name?: string | null, avatarUrl?: string | null, contactNumber?: string | null }, ratingSummary: { average?: number | null, count: number } } | null, tasksPosted: Array<{ id: string, title: string, status: TaskStatus, categories: Array<string> }>, profile: { name?: string | null, contactNumber?: string | null, avatarUrl?: string | null } };

export type AdminUserDetailQueryVariables = Exact<{
  id: Scalars['ID']['input'];
}>;


export type AdminUserDetailQuery = { adminUsers: { items: Array<{ id: string, email: string, emailVerified: boolean, phoneVerified: boolean, createdAt: any, disabled: boolean, deletionScheduledFor?: any | null, worker?: { id: string, userId: string, legalName?: string | null, tagline?: string | null, bio?: string | null, primaryCategory?: WorkerPrimaryCategory | null, yearsExperience?: number | null, isVerified: boolean, identityVerification: IdentityVerificationStatus, skills: Array<string>, phoneVerified: boolean, emailVerified: boolean, memberSince?: any | null, serviceAreaLabel?: string | null, verification?: { complete: boolean, rightToWork: { shareCode?: string | null, renewalShareCode?: string | null, status: WorkerCheckStatus, method?: RightToWorkMethod | null, pendingMethod?: RightToWorkMethod | null, submittedAt?: any | null, checkedAt?: any | null, expiresAt?: any | null, recheckAt?: any | null, recheckDue: boolean, renewalPending: boolean }, identity: { status: WorkerCheckStatus }, taxDetails: { complete: boolean, kind?: WorkerTaxDetailsKind | null } } | null, membership: { planName: string, subscriptionStatus: WorkerSubscriptionStatus, trialEndsAt?: any | null, currentPeriodEnd?: any | null, cancelAtPeriodEnd: boolean, hasPro: boolean, quotesUsedThisMonth: number, freeQuotesPerMonth: number }, adminPro?: { until?: any | null, grantedAt: any, grantedBy?: string | null } | null, profile: { name?: string | null, avatarUrl?: string | null, contactNumber?: string | null }, ratingSummary: { average?: number | null, count: number } } | null, profile: { dateOfBirth?: any | null, name?: string | null, contactNumber?: string | null, avatarUrl?: string | null }, tasksPosted: Array<{ id: string, createdAt: any, title: string, status: TaskStatus, categories: Array<string>, suspension?: { bySlashie: boolean, posterSuspended: boolean } | null, datetime?: { date?: string | null, time?: string | null, type: TaskDateTimeType } | null, budget?: { amount: number, currency: Currency, unit: TaskBudgetUnit, customUnit?: string | null } | null }> }> } };

export type AdminWorkerWorkQueryVariables = Exact<{
  id: Scalars['ID']['input'];
  quotes: Scalars['Int']['input'];
}>;


export type AdminWorkerWorkQuery = { adminUsers: { items: Array<{ id: string, worker?: { id: string, adminQuotes: Array<{ id: string, status: QuoteStatus, createdAt: any, price?: { amount: number, currency: Currency } | null, task: { id: string, title: string, status: TaskStatus } }>, reviews: Array<{ id: string, authorUserId: string, authorFirstName?: string | null, authorLastInitial?: string | null, stars: number, comment?: string | null, createdAt: any }> } | null }> } };

export type AdminWorkerCheckQueryVariables = Exact<{
  id: Scalars['ID']['input'];
}>;


export type AdminWorkerCheckQuery = { adminUsers: { items: Array<{ id: string, email: string, createdAt: any, profile: { name?: string | null, contactNumber?: string | null, dateOfBirth?: any | null }, worker?: { id: string, legalName?: string | null, primaryCategory?: WorkerPrimaryCategory | null, serviceAreaLabel?: string | null, profile: { contactNumber?: string | null }, verification?: { rightToWork: { status: WorkerCheckStatus, method?: RightToWorkMethod | null, pendingMethod?: RightToWorkMethod | null, shareCode?: string | null, submittedAt?: any | null, checkedAt?: any | null, expiresAt?: any | null, recheckAt?: any | null, recheckDue: boolean, renewalPending: boolean, renewalShareCode?: string | null }, taxDetails: { complete: boolean } } | null } | null }> } };

export type AdminReportedPersonQueryVariables = Exact<{
  id?: InputMaybe<Scalars['ID']['input']>;
  search?: InputMaybe<Scalars['String']['input']>;
}>;


export type AdminReportedPersonQuery = { adminUsers: { items: Array<{ id: string, email: string, emailVerified: boolean, phoneVerified: boolean, createdAt: any, disabled: boolean, deletionScheduledFor?: any | null, tasksPosted: Array<{ id: string }>, profile: { name?: string | null, contactNumber?: string | null, avatarUrl?: string | null }, worker?: { id: string, userId: string, legalName?: string | null, tagline?: string | null, bio?: string | null, primaryCategory?: WorkerPrimaryCategory | null, yearsExperience?: number | null, isVerified: boolean, identityVerification: IdentityVerificationStatus, skills: Array<string>, phoneVerified: boolean, emailVerified: boolean, memberSince?: any | null, serviceAreaLabel?: string | null, profile: { name?: string | null, avatarUrl?: string | null, contactNumber?: string | null }, ratingSummary: { average?: number | null, count: number } } | null }> } };

export type AdminUpdateTaskMutationVariables = Exact<{
  id: Scalars['ID']['input'];
  input: AdminUpdateTaskInput;
}>;


export type AdminUpdateTaskMutation = { adminUpdateTask: { id: string, title: string, description: string, categories: Array<string>, status: TaskStatus, createdAt: any, views: number, paymentMethods: Array<TaskPaymentMethod>, suspension?: { bySlashie: boolean, posterSuspended: boolean } | null, datetime?: { date?: string | null, time?: string | null, type: TaskDateTimeType } | null, budget?: { amount: number, currency: Currency, unit: TaskBudgetUnit, customUnit?: string | null } | null, location: { lat?: number | null, lng?: number | null, name?: string | null, address?: string | null }, poster?: { id: string, email: string, profile: { name?: string | null, avatarUrl?: string | null } } | null } };

export type AdminSetTaskSuspendedMutationVariables = Exact<{
  id: Scalars['ID']['input'];
  suspended: Scalars['Boolean']['input'];
}>;


export type AdminSetTaskSuspendedMutation = { adminSetTaskSuspended: { id: string, title: string, description: string, categories: Array<string>, status: TaskStatus, createdAt: any, views: number, paymentMethods: Array<TaskPaymentMethod>, suspension?: { bySlashie: boolean, posterSuspended: boolean } | null, datetime?: { date?: string | null, time?: string | null, type: TaskDateTimeType } | null, budget?: { amount: number, currency: Currency, unit: TaskBudgetUnit, customUnit?: string | null } | null, location: { lat?: number | null, lng?: number | null, name?: string | null, address?: string | null }, poster?: { id: string, email: string, profile: { name?: string | null, avatarUrl?: string | null } } | null } };

export type AdminUpdateUserMutationVariables = Exact<{
  id: Scalars['ID']['input'];
  input: AdminUpdateUserInput;
}>;


export type AdminUpdateUserMutation = { adminUpdateUser: { id: string, email: string, emailVerified: boolean, phoneVerified: boolean, createdAt: any, disabled: boolean, deletionScheduledFor?: any | null, profile: { name?: string | null, contactNumber?: string | null, avatarUrl?: string | null }, worker?: { id: string, userId: string, legalName?: string | null, tagline?: string | null, bio?: string | null, primaryCategory?: WorkerPrimaryCategory | null, yearsExperience?: number | null, isVerified: boolean, identityVerification: IdentityVerificationStatus, skills: Array<string>, phoneVerified: boolean, emailVerified: boolean, memberSince?: any | null, serviceAreaLabel?: string | null, profile: { name?: string | null, avatarUrl?: string | null, contactNumber?: string | null }, ratingSummary: { average?: number | null, count: number } } | null } };

export type AdminSetWorkerProMutationVariables = Exact<{
  userId: Scalars['ID']['input'];
  until?: InputMaybe<Scalars['DateTime']['input']>;
}>;


export type AdminSetWorkerProMutation = { adminSetWorkerPro: { id: string } };

export type AdminRecordRightToWorkCheckMutationVariables = Exact<{
  userId: Scalars['ID']['input'];
  passed: Scalars['Boolean']['input'];
  method: RightToWorkMethod;
  expiresAt?: InputMaybe<Scalars['DateTime']['input']>;
  recheckAt?: InputMaybe<Scalars['DateTime']['input']>;
}>;


export type AdminRecordRightToWorkCheckMutation = { adminRecordRightToWorkCheck: { id: string } };

export type AdminEndWorkerProMutationVariables = Exact<{
  userId: Scalars['ID']['input'];
}>;


export type AdminEndWorkerProMutation = { adminEndWorkerPro: { id: string } };

export type AdminSetUserDisabledMutationVariables = Exact<{
  id: Scalars['ID']['input'];
  disabled: Scalars['Boolean']['input'];
}>;


export type AdminSetUserDisabledMutation = { adminSetUserDisabled: { id: string, email: string, emailVerified: boolean, phoneVerified: boolean, createdAt: any, disabled: boolean, deletionScheduledFor?: any | null, profile: { name?: string | null, contactNumber?: string | null, avatarUrl?: string | null }, worker?: { id: string, userId: string, legalName?: string | null, tagline?: string | null, bio?: string | null, primaryCategory?: WorkerPrimaryCategory | null, yearsExperience?: number | null, isVerified: boolean, identityVerification: IdentityVerificationStatus, skills: Array<string>, phoneVerified: boolean, emailVerified: boolean, memberSince?: any | null, serviceAreaLabel?: string | null, profile: { name?: string | null, avatarUrl?: string | null, contactNumber?: string | null }, ratingSummary: { average?: number | null, count: number } } | null } };

export type ReportFieldsFragment = { id: string, targetId: string, targetType: ReportTargetType, reason: ReportReason, details?: string | null, status: ReportStatus, targetUrl?: string | null, createdAt: any, updatedAt: any, reporterUserId: string, reporterEmail?: string | null, targetLabel?: string | null, reporter?: { id: string, email: string, profile: { name?: string | null } } | null };

export type AdminReportsQueryVariables = Exact<{
  id?: InputMaybe<Scalars['ID']['input']>;
  status?: InputMaybe<ReportStatus>;
  targetType?: InputMaybe<ReportTargetType>;
  about?: InputMaybe<Scalars['ID']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
  after?: InputMaybe<Scalars['String']['input']>;
}>;


export type AdminReportsQuery = { adminReports: { nextCursor?: string | null, items: Array<{ id: string, targetId: string, targetType: ReportTargetType, reason: ReportReason, details?: string | null, status: ReportStatus, targetUrl?: string | null, createdAt: any, updatedAt: any, reporterUserId: string, reporterEmail?: string | null, targetLabel?: string | null, reporter?: { id: string, email: string, profile: { name?: string | null } } | null }> } };

export type ReviewFieldsFragment = { id: string, taskId: string, authorUserId: string, subjectUserId: string, stars: number, comment?: string | null, createdAt: any, hiddenAt?: any | null };

export type AdminReviewQueryVariables = Exact<{
  id: Scalars['ID']['input'];
}>;


export type AdminReviewQuery = { adminReview: { hiddenBy?: ReviewHiddenBy | null, review: { id: string, taskId: string, authorUserId: string, subjectUserId: string, stars: number, comment?: string | null, createdAt: any, hiddenAt?: any | null } } };

export type AdminReviewPeopleQueryVariables = Exact<{
  author: Scalars['ID']['input'];
  subject: Scalars['ID']['input'];
}>;


export type AdminReviewPeopleQuery = { author: { items: Array<{ id: string, email: string, profile: { name?: string | null } }> }, subject: { items: Array<{ id: string, email: string, profile: { name?: string | null } }> } };

export type AdminHideReviewMutationVariables = Exact<{
  id: Scalars['ID']['input'];
}>;


export type AdminHideReviewMutation = { adminHideReview: { id: string, taskId: string, authorUserId: string, subjectUserId: string, stars: number, comment?: string | null, createdAt: any, hiddenAt?: any | null } };

export type AdminShowReviewMutationVariables = Exact<{
  id: Scalars['ID']['input'];
}>;


export type AdminShowReviewMutation = { adminShowReview: { id: string, taskId: string, authorUserId: string, subjectUserId: string, stars: number, comment?: string | null, createdAt: any, hiddenAt?: any | null } };

export type AdminUpdateReportStatusMutationVariables = Exact<{
  id: Scalars['ID']['input'];
  status: ReportStatus;
}>;


export type AdminUpdateReportStatusMutation = { adminUpdateReportStatus: { id: string, targetId: string, targetType: ReportTargetType, reason: ReportReason, details?: string | null, status: ReportStatus, targetUrl?: string | null, createdAt: any, updatedAt: any, reporterUserId: string, reporterEmail?: string | null, targetLabel?: string | null, reporter?: { id: string, email: string, profile: { name?: string | null } } | null } };

export type FeedbackFieldsFragment = { id: string, userId?: string | null, email: string, name?: string | null, category: FeedbackCategory, rating?: number | null, message: string, pageUrl?: string | null, path?: string | null, userAgent?: string | null, status: FeedbackStatus, ackEmailSentAt?: any | null, createdAt: any, updatedAt: any };

export type AdminFeedbacksQueryVariables = Exact<{
  id?: InputMaybe<Scalars['ID']['input']>;
  status?: InputMaybe<FeedbackStatus>;
  category?: InputMaybe<FeedbackCategory>;
  email?: InputMaybe<Scalars['String']['input']>;
  first?: InputMaybe<Scalars['Int']['input']>;
  after?: InputMaybe<Scalars['String']['input']>;
}>;


export type AdminFeedbacksQuery = { adminFeedbacks: { nextCursor?: string | null, items: Array<{ id: string, userId?: string | null, email: string, name?: string | null, category: FeedbackCategory, rating?: number | null, message: string, pageUrl?: string | null, path?: string | null, userAgent?: string | null, status: FeedbackStatus, ackEmailSentAt?: any | null, createdAt: any, updatedAt: any }> } };

export type AdminUpdateFeedbackStatusMutationVariables = Exact<{
  id: Scalars['ID']['input'];
  status: FeedbackStatus;
}>;


export type AdminUpdateFeedbackStatusMutation = { adminUpdateFeedbackStatus: { id: string, userId?: string | null, email: string, name?: string | null, category: FeedbackCategory, rating?: number | null, message: string, pageUrl?: string | null, path?: string | null, userAgent?: string | null, status: FeedbackStatus, ackEmailSentAt?: any | null, createdAt: any, updatedAt: any } };

export type AdminFeedbackDraftReplyQueryVariables = Exact<{
  id: Scalars['ID']['input'];
}>;


export type AdminFeedbackDraftReplyQuery = { adminFeedbackDraftReply: { subject: string, bodyText: string, bodyHtml?: string | null } };

export type AdminSendSystemFlashMutationVariables = Exact<{
  input: AdminSendSystemFlashInput;
}>;


export type AdminSendSystemFlashMutation = { adminSendSystemFlash: { dryRun: boolean, recipientCount: number, audit: { id: string } } };

export type AdminOpsSummaryQueryVariables = Exact<{
  range: AdminOpsRange;
}>;


export type AdminOpsSummaryQuery = { adminOpsSummary: { range: AdminOpsRange, dateFrom: any, dateTo: any, previousDateFrom: any, previousDateTo: any, openReports: number, hiddenTasks: number, disabledUsers: number, rightToWorkWaiting: number, newUsers: { current: number, previous: number, percentChange?: number | null }, tasksCreated: { current: number, previous: number, percentChange?: number | null }, workersRegistered: { current: number, previous: number, percentChange?: number | null }, quotesSent: { current: number, previous: number, percentChange?: number | null }, quotesAccepted: { current: number, previous: number, percentChange?: number | null }, ordersOpened: { current: number, previous: number, percentChange?: number | null }, jobsCompleted: { current: number, previous: number, percentChange?: number | null }, reportsSubmitted: { current: number, previous: number, percentChange?: number | null }, tasksByStatus: Array<{ status: TaskStatus, count: number }> } };

export type AdminWaitingCountsQueryVariables = Exact<{ [key: string]: never; }>;


export type AdminWaitingCountsQuery = { adminOpsSummary: { openReports: number, rightToWorkWaiting: number }, adminFeedbackSummary: { open: number } };

export type PopularTaskCategoriesQueryVariables = Exact<{
  first?: InputMaybe<Scalars['Int']['input']>;
}>;


export type PopularTaskCategoriesQuery = { popularTaskCategories: Array<string> };

export type AiKeyFieldsFragment = { id: string, name: string, last4: string, madeBy: string, createdAt: any, lastUsedAt?: any | null, revokedAt?: any | null, revokedBy?: string | null };

export type AdminAiKeysQueryVariables = Exact<{ [key: string]: never; }>;


export type AdminAiKeysQuery = { adminAiKeys: Array<{ id: string, name: string, last4: string, madeBy: string, createdAt: any, lastUsedAt?: any | null, revokedAt?: any | null, revokedBy?: string | null }> };

export type AdminCreateAiKeyMutationVariables = Exact<{
  name: Scalars['String']['input'];
}>;


export type AdminCreateAiKeyMutation = { adminCreateAiKey: { key: string, aiKey: { id: string, name: string, last4: string, madeBy: string, createdAt: any, lastUsedAt?: any | null, revokedAt?: any | null, revokedBy?: string | null } } };

export type AdminRevokeAiKeyMutationVariables = Exact<{
  id: Scalars['ID']['input'];
}>;


export type AdminRevokeAiKeyMutation = { adminRevokeAiKey: { id: string, name: string, last4: string, madeBy: string, createdAt: any, lastUsedAt?: any | null, revokedAt?: any | null, revokedBy?: string | null } };

export type LlmKeyFieldsFragment = { id: string, provider: LlmProvider, label: string, last4: string, defaultModel?: string | null, isDefault: boolean, addedBy: string, createdAt: any, replacedAt?: any | null, lastUsedAt?: any | null };

export type AdminLlmKeysQueryVariables = Exact<{ [key: string]: never; }>;


export type AdminLlmKeysQuery = { adminLlmKeys: Array<{ id: string, provider: LlmProvider, label: string, last4: string, defaultModel?: string | null, isDefault: boolean, addedBy: string, createdAt: any, replacedAt?: any | null, lastUsedAt?: any | null }> };

export type AdminAddLlmKeyMutationVariables = Exact<{
  input: AdminAddLlmKeyInput;
}>;


export type AdminAddLlmKeyMutation = { adminAddLlmKey: { id: string, provider: LlmProvider, label: string, last4: string, defaultModel?: string | null, isDefault: boolean, addedBy: string, createdAt: any, replacedAt?: any | null, lastUsedAt?: any | null } };

export type AdminUpdateLlmKeyMutationVariables = Exact<{
  id: Scalars['ID']['input'];
  input: AdminUpdateLlmKeyInput;
}>;


export type AdminUpdateLlmKeyMutation = { adminUpdateLlmKey: { id: string, provider: LlmProvider, label: string, last4: string, defaultModel?: string | null, isDefault: boolean, addedBy: string, createdAt: any, replacedAt?: any | null, lastUsedAt?: any | null } };

export type AdminReplaceLlmKeyMutationVariables = Exact<{
  id: Scalars['ID']['input'];
  key: Scalars['String']['input'];
}>;


export type AdminReplaceLlmKeyMutation = { adminReplaceLlmKey: { id: string, provider: LlmProvider, label: string, last4: string, defaultModel?: string | null, isDefault: boolean, addedBy: string, createdAt: any, replacedAt?: any | null, lastUsedAt?: any | null } };

export type AdminDeleteLlmKeyMutationVariables = Exact<{
  id: Scalars['ID']['input'];
}>;


export type AdminDeleteLlmKeyMutation = { adminDeleteLlmKey: string };

export type AdminWebsiteStatsQueryVariables = Exact<{
  range: AdminOpsRange;
}>;


export type AdminWebsiteStatsQuery = { adminWebsiteStats: { configured: boolean, error?: string | null, totals: Array<{ event: string, count: number, users: number }>, visitors: Array<{ day: string, users: number, before?: { day: string, users: number } | null }> } };

export type AnalyticsFieldsFragment = { configured: boolean, error?: string | null, events: Array<{ timestamp: string, event: string, distinctId: string }>, counts: Array<{ event: string, count: number, users: number }> };

export type AdminPersonAnalyticsQueryVariables = Exact<{
  userId: Scalars['ID']['input'];
  email?: InputMaybe<Scalars['String']['input']>;
}>;


export type AdminPersonAnalyticsQuery = { adminPersonAnalytics: { configured: boolean, error?: string | null, events: Array<{ timestamp: string, event: string, distinctId: string }>, counts: Array<{ event: string, count: number, users: number }> } };

export type AdminTaskAnalyticsQueryVariables = Exact<{
  taskId: Scalars['ID']['input'];
}>;


export type AdminTaskAnalyticsQuery = { adminTaskAnalytics: { configured: boolean, error?: string | null, events: Array<{ timestamp: string, event: string, distinctId: string }>, counts: Array<{ event: string, count: number, users: number }> } };

export type ProgressItemFieldsFragment = { text: string, done?: boolean | null };

export type AdminProgressQueryVariables = Exact<{ [key: string]: never; }>;


export type AdminProgressQuery = { adminProgress: { fetchedAt: any, reports: Array<{ path: string, title: string, domain?: string | null, status?: AdminProgressStatus | null, priority?: AdminProgressPriority | null, owner?: string | null, lastUpdated?: string | null, isOld: boolean, summary?: string | null, boxesDone: number, boxesTotal: number, now: Array<{ text: string, done?: boolean | null }>, next: Array<{ text: string, done?: boolean | null }>, blocked: Array<{ text: string, done?: boolean | null }>, doneLately: Array<{ text: string, done?: boolean | null }> }> } };

export type WeeklyAnalysisFieldsFragment = { state: AdminWeeklyAnalysisState, isDue: boolean, error?: string | null, analysis?: { summary: string, generatedAt: any, priorities: Array<{ title: string, why: string, nextStep: string, domain?: string | null }>, risks: Array<{ title: string, why: string, domain?: string | null }> } | null };

export type AdminWeeklyAnalysisQueryVariables = Exact<{ [key: string]: never; }>;


export type AdminWeeklyAnalysisQuery = { adminWeeklyAnalysis: { state: AdminWeeklyAnalysisState, isDue: boolean, error?: string | null, analysis?: { summary: string, generatedAt: any, priorities: Array<{ title: string, why: string, nextStep: string, domain?: string | null }>, risks: Array<{ title: string, why: string, domain?: string | null }> } | null } };

export type AdminRefreshWeeklyAnalysisMutationVariables = Exact<{ [key: string]: never; }>;


export type AdminRefreshWeeklyAnalysisMutation = { adminRefreshWeeklyAnalysis: { state: AdminWeeklyAnalysisState, isDue: boolean, error?: string | null, analysis?: { summary: string, generatedAt: any, priorities: Array<{ title: string, why: string, nextStep: string, domain?: string | null }>, risks: Array<{ title: string, why: string, domain?: string | null }> } | null } };

export type AdminWikiTreeQueryVariables = Exact<{
  repo: AdminWikiRepo;
}>;


export type AdminWikiTreeQuery = { adminWikiTree: { repo: AdminWikiRepo, url: string, files: Array<{ path: string }> } };

export type AdminWikiFileQueryVariables = Exact<{
  repo: AdminWikiRepo;
  path: Scalars['String']['input'];
}>;


export type AdminWikiFileQuery = { adminWikiFile: { repo: AdminWikiRepo, path: string, title: string, body: string, url: string, properties: Array<{ name: string, values: Array<string> }> } };

export type AdminWikiSearchQueryVariables = Exact<{
  repo: AdminWikiRepo;
  query: Scalars['String']['input'];
}>;


export type AdminWikiSearchQuery = { adminWikiSearch: Array<{ path: string, title: string, excerpts: Array<string> }> };

export type AdminIssueBoardQueryVariables = Exact<{ [key: string]: never; }>;


export type AdminIssueBoardQuery = { adminIssueBoard: { fetchedAt: any, isCut: boolean, repos: Array<string>, issues: Array<{ id: string, repo: string, number: number, title: string, url: string, column: AdminIssueColumn, isNotPlanned: boolean, assignees: Array<string>, comments: number, updatedAt: any, closedAt?: any | null, labels: Array<{ name: string, color: string }> }> } };
