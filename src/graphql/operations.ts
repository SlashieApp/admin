import { gql } from 'graphql-tag'

export const LoginWithGoogle = gql`
  mutation LoginWithGoogle($token: String!) {
    loginWithMethod(input: { method: GOOGLE, oauthToken: $token }) {
      token
      user {
        id
        email
        emailVerified
      }
    }
  }
`

export const Me = gql`
  query Me {
    me {
      id
      email
      emailVerified
      profile {
        name
        avatarUrl
      }
    }
  }
`

const USER_ADMIN_FIELDS = gql`
  fragment UserAdminFields on User {
    id
    email
    emailVerified
    phoneVerified
    createdAt
    disabled
    deletionScheduledFor
    profile {
      name
      contactNumber
      avatarUrl
    }
    worker {
      id
      userId
      legalName
      tagline
      bio
      primaryCategory
      yearsExperience
      isVerified
      identityVerification
      skills
      phoneVerified
      emailVerified
      memberSince
      serviceAreaLabel
      profile {
        name
        avatarUrl
        contactNumber
      }
      ratingSummary {
        average
        count
      }
    }
  }
`

const TASK_LIST_FIELDS = gql`
  fragment TaskListFields on Task {
    id
    title
    description
    categories
    status
    createdAt
    views
    suspension {
      bySlashie
      posterSuspended
    }
    datetime {
      date
      time
      type
    }
    budget {
      amount
      currency
      unit
      customUnit
    }
    paymentMethods
    location {
      lat
      lng
      name
      address
    }
    poster {
      id
      email
      profile {
        name
        avatarUrl
      }
    }
  }
`

const WORKER_FIELDS = gql`
  fragment WorkerAdminFields on worker {
    id
    userId
    legalName
    bio
    tagline
    primaryCategory
    yearsExperience
    isVerified
    identityVerification
    skills
    qualifications
    quotesSentCount
    phoneVerified
    emailVerified
    memberSince
    serviceAreaLabel
    profile {
      name
      avatarUrl
      contactNumber
    }
    user {
      id
      email
    }
    preferredLocation {
      name
      lat
      lng
    }
    serviceArea {
      label
      radiusMiles
    }
    ratingSummary {
      average
      count
    }
  }
`

const ADMIN_TASK_DOSSIER = gql`
  fragment AdminTaskDossierFields on AdminTaskDossier {
    task {
      ...TaskListFields
    }
    poster {
      ...UserAdminFields
    }
    workers {
      ...WorkerAdminFields
    }
    quotes {
      id
      status
      message
      createdAt
      workerSuspended
      price {
        amount
        currency
      }
      worker {
        id
        email
        profile {
          name
        }
        worker {
          id
          legalName
          isVerified
          profile {
            name
          }
        }
      }
    }
    orders {
      id
      status
      createdAt
      workerUserId
      customerUserId
      quoteId
      agreedPrice {
        amount
        currency
      }
      bookedStart
      bookedEnd
      closedAt
      pendingRequest {
        kind
        requestedByUserId
        requestedAt
        proposedSlots {
          start
        }
      }
      rescheduleHistory {
        previousStart
        start
        requestedByUserId
        confirmedAt
      }
    }
    activity {
      source
      type
      title
      body
      createdAt
      actorUserId
      actorLabel
      visibleToUserIds
      quoteId
      orderId
    }
  }
`

export const AdminTasks = gql`
  ${TASK_LIST_FIELDS}
  query AdminTasks($filter: AdminTaskFilter, $first: Int, $after: String) {
    adminTasks(filter: $filter, first: $first, after: $after) {
      nextCursor
      items {
        ...TaskListFields
      }
    }
  }
`

export const AdminTask = gql`
  ${TASK_LIST_FIELDS}
  ${USER_ADMIN_FIELDS}
  ${WORKER_FIELDS}
  ${ADMIN_TASK_DOSSIER}
  query AdminTask($id: ID!) {
    adminTask(id: $id) {
      ...AdminTaskDossierFields
    }
  }
`

/** By itself: the API asks the file storage for them, which can fail. */
export const AdminTaskPhotos = gql`
  query AdminTaskPhotos($id: ID!) {
    adminTask(id: $id) {
      task {
        id
        images
      }
    }
  }
`

/** What the quick search shows of a person. The list asks for much more. */
export const AdminFindPeople = gql`
  query AdminFindPeople($search: String, $id: ID, $first: Int) {
    adminUsers(search: $search, id: $id, first: $first) {
      items {
        id
        email
        disabled
        profile {
          name
        }
        worker {
          id
        }
      }
    }
  }
`

/** What the quick search shows of a task. */
export const AdminFindTasks = gql`
  query AdminFindTasks($filter: AdminTaskFilter, $first: Int) {
    adminTasks(filter: $filter, first: $first) {
      items {
        id
        title
        status
        categories
        suspension {
          bySlashie
          posterSuspended
        }
        poster {
          id
          profile {
            name
          }
        }
      }
    }
  }
`

export const AdminUsers = gql`
  ${USER_ADMIN_FIELDS}
  query AdminUsers(
    $search: String
    $id: ID
    $disabled: Boolean
    $isWorker: Boolean
    $createdAfter: DateTime
    $createdBefore: DateTime
    $rightToWorkWaiting: Boolean
    $first: Int
    $after: String
  ) {
    adminUsers(
      search: $search
      id: $id
      disabled: $disabled
      isWorker: $isWorker
      createdAfter: $createdAfter
      createdBefore: $createdBefore
      rightToWorkWaiting: $rightToWorkWaiting
      first: $first
      after: $after
    ) {
      nextCursor
      items {
        ...UserAdminFields
        worker {
          id
          # The state of their right to work, and which kind of check waits
          # since when (BE-174). Never the share code or the date of birth.
          verification {
            complete
            rightToWork {
              status
              method
              pendingMethod
              submittedAt
              recheckDue
              renewalPending
            }
          }
        }
      }
    }
  }
`

/** One person, as the user page shows them. */
const USER_DETAIL_FIELDS = gql`
  ${USER_ADMIN_FIELDS}
  fragment UserDetailFields on User {
    ...UserAdminFields
    worker {
      id
      # The plan as the worker sees it, and Slashie Pro given in admin (BE-117).
      membership {
        planName
        subscriptionStatus
        trialEndsAt
        currentPeriodEnd
        cancelAtPeriodEnd
        hasPro
        quotesUsedThisMonth
        freeQuotesPerMonth
      }
      adminPro {
        until
        grantedAt
        grantedBy
      }
      # The checks (BE-158). Right to work is recorded by hand here (FE-646, BE-174).
      verification {
        complete
        identity {
          status
        }
        rightToWork {
          status
          method
          pendingMethod
          submittedAt
          checkedAt
          expiresAt
          recheckAt
          recheckDue
          renewalPending
        }
        taxDetails {
          complete
          kind
        }
      }
    }
    tasksPosted {
      id
      title
      status
      categories
    }
  }
`

export const AdminUserDetail = gql`
  ${USER_DETAIL_FIELDS}
  query AdminUserDetail($id: ID!) {
    adminUsers(id: $id, first: 1) {
      items {
        ...UserDetailFields
        # For a person at the panel only, never an assistant: the share code
        # and the date of birth it is checked with on gov.uk.
        worker {
          id
          verification {
            rightToWork {
              shareCode
              renewalShareCode
            }
          }
        }
        profile {
          dateOfBirth
        }
        tasksPosted {
          id
          createdAt
          suspension {
            bySlashie
            posterSuspended
          }
          datetime {
            date
            time
            type
          }
          budget {
            amount
            currency
            unit
            customUnit
          }
        }
      }
    }
  }
`

/** What a worker's page lists: the quotes they sent, and the reviews people see. */
export const AdminWorkerWork = gql`
  query AdminWorkerWork($id: ID!, $quotes: Int!) {
    adminUsers(id: $id, first: 1) {
      items {
        id
        worker {
          id
          adminQuotes(first: $quotes) {
            id
            status
            createdAt
            price {
              amount
              currency
            }
            task {
              id
              title
              status
            }
          }
          reviews {
            id
            authorUserId
            authorFirstName
            authorLastInitial
            stars
            comment
            createdAt
          }
        }
      }
    }
  }
`

/**
 * One worker's check in the Inbox. For a person at the panel only, never an
 * assistant: it has the share code and the date of birth.
 */
export const AdminWorkerCheck = gql`
  query AdminWorkerCheck($id: ID!) {
    adminUsers(id: $id, first: 1) {
      items {
        id
        email
        createdAt
        profile {
          name
          contactNumber
          dateOfBirth
        }
        worker {
          id
          legalName
          primaryCategory
          serviceAreaLabel
          profile {
            contactNumber
          }
          verification {
            rightToWork {
              status
              method
              pendingMethod
              shareCode
              submittedAt
              checkedAt
              expiresAt
              recheckAt
              recheckDue
              renewalPending
              renewalShareCode
            }
            taxDetails {
              complete
            }
          }
        }
      }
    }
  }
`

/** Who a report is about, with nothing in it that only their check needs. */
export const AdminReportedPerson = gql`
  ${USER_ADMIN_FIELDS}
  query AdminReportedPerson($id: ID, $search: String) {
    adminUsers(id: $id, search: $search, first: 5) {
      items {
        ...UserAdminFields
        tasksPosted {
          id
        }
      }
    }
  }
`

/**
 * What an assistant reads about a person (admin MCP `get_user`, BE-174):
 * the user page without the share code and the date of birth, plus how
 * finished the worker's profile is.
 */
export const AdminUserForAssistant = gql`
  ${USER_DETAIL_FIELDS}
  query AdminUserForAssistant($id: ID!) {
    adminUsers(id: $id, first: 1) {
      items {
        ...UserDetailFields
        worker {
          id
          publishState
          hiddenForVerification
          profileGaps
          setupProgress {
            isComplete
            currentSubStep
          }
          qualifications
          travelRadiusMiles
          portfolioUrls
          quotesSentCount
          completedJobsCount
          verification {
            gateEnabled
            missing
            taxDetails {
              dateOfBirthOnFile
            }
          }
        }
      }
    }
  }
`

/** A worker's quotes, finished jobs and reviews, newest first (BE-174). */
export const AdminWorkerHistory = gql`
  query AdminWorkerHistory($id: ID!, $first: Int!) {
    adminUsers(id: $id, first: 1) {
      items {
        id
        worker {
          id
          quotesSentCount
          adminQuotes(first: $first) {
            id
            status
            message
            createdAt
            closedAt
            price {
              amount
              currency
            }
            task {
              id
              title
              categories
              status
            }
          }
          completedJobsCount
          completedJobs(first: $first) {
            taskId
            title
            categories
            areaLabel
            completedAt
            rating
          }
          ratingSummary {
            average
            count
          }
          reviews {
            id
            stars
            comment
            jobTitle
            createdAt
          }
        }
      }
    }
  }
`

export const AdminUpdateTask = gql`
  ${TASK_LIST_FIELDS}
  mutation AdminUpdateTask($id: ID!, $input: AdminUpdateTaskInput!) {
    adminUpdateTask(id: $id, input: $input) {
      ...TaskListFields
    }
  }
`

/** Ops suspension of a task (BE-108). Replaces the deprecated `hidden` flag. */
export const AdminSetTaskSuspended = gql`
  ${TASK_LIST_FIELDS}
  mutation AdminSetTaskSuspended($id: ID!, $suspended: Boolean!) {
    adminSetTaskSuspended(id: $id, suspended: $suspended) {
      ...TaskListFields
    }
  }
`

export const AdminUpdateUser = gql`
  ${USER_ADMIN_FIELDS}
  mutation AdminUpdateUser($id: ID!, $input: AdminUpdateUserInput!) {
    adminUpdateUser(id: $id, input: $input) {
      ...UserAdminFields
    }
  }
`

export const AdminSetWorkerPro = gql`
  mutation AdminSetWorkerPro($userId: ID!, $until: DateTime) {
    adminSetWorkerPro(userId: $userId, until: $until) {
      id
    }
  }
`

export const AdminRecordRightToWorkCheck = gql`
  mutation AdminRecordRightToWorkCheck(
    $userId: ID!
    $passed: Boolean!
    $method: RightToWorkMethod!
    $expiresAt: DateTime
    $recheckAt: DateTime
  ) {
    adminRecordRightToWorkCheck(
      userId: $userId
      passed: $passed
      method: $method
      expiresAt: $expiresAt
      recheckAt: $recheckAt
    ) {
      id
    }
  }
`

export const AdminEndWorkerPro = gql`
  mutation AdminEndWorkerPro($userId: ID!) {
    adminEndWorkerPro(userId: $userId) {
      id
    }
  }
`

export const AdminSetUserDisabled = gql`
  ${USER_ADMIN_FIELDS}
  mutation AdminSetUserDisabled($id: ID!, $disabled: Boolean!) {
    adminSetUserDisabled(id: $id, disabled: $disabled) {
      ...UserAdminFields
    }
  }
`

const REPORT_FIELDS = gql`
  fragment ReportFields on Report {
    id
    targetId
    targetType
    reason
    details
    status
    targetUrl
    createdAt
    updatedAt
    reporterUserId
    reporterEmail
    targetLabel
    reporter {
      id
      email
      profile {
        name
      }
    }
  }
`

export const AdminReports = gql`
  ${REPORT_FIELDS}
  query AdminReports(
    $id: ID
    $status: ReportStatus
    $targetType: ReportTargetType
    $about: ID
    $first: Int
    $after: String
  ) {
    adminReports(
      id: $id
      status: $status
      targetType: $targetType
      about: $about
      first: $first
      after: $after
    ) {
      nextCursor
      items {
        ...ReportFields
      }
    }
  }
`

const REVIEW_FIELDS = gql`
  fragment ReviewFields on Review {
    id
    taskId
    authorUserId
    subjectUserId
    stars
    comment
    createdAt
    hiddenAt
  }
`

/** A reported review, hidden or not (BE-184). */
export const AdminReview = gql`
  ${REVIEW_FIELDS}
  query AdminReview($id: ID!) {
    adminReview(id: $id) {
      hiddenBy
      review {
        ...ReviewFields
      }
    }
  }
`

/** Who wrote a review, and who it is about. */
export const AdminReviewPeople = gql`
  query AdminReviewPeople($author: ID!, $subject: ID!) {
    author: adminUsers(id: $author, first: 1) {
      items {
        id
        email
        profile {
          name
        }
      }
    }
    subject: adminUsers(id: $subject, first: 1) {
      items {
        id
        email
        profile {
          name
        }
      }
    }
  }
`

export const AdminHideReview = gql`
  ${REVIEW_FIELDS}
  mutation AdminHideReview($id: ID!) {
    adminHideReview(id: $id) {
      ...ReviewFields
    }
  }
`

export const AdminShowReview = gql`
  ${REVIEW_FIELDS}
  mutation AdminShowReview($id: ID!) {
    adminShowReview(id: $id) {
      ...ReviewFields
    }
  }
`

export const AdminUpdateReportStatus = gql`
  ${REPORT_FIELDS}
  mutation AdminUpdateReportStatus($id: ID!, $status: ReportStatus!) {
    adminUpdateReportStatus(id: $id, status: $status) {
      ...ReportFields
    }
  }
`

const FEEDBACK_FIELDS = gql`
  fragment FeedbackFields on Feedback {
    id
    userId
    email
    name
    category
    rating
    message
    pageUrl
    path
    userAgent
    status
    ackEmailSentAt
    createdAt
    updatedAt
  }
`

/** The smallest read only an admin gets. `assertAdmin` asks it (BE-175). */
export const AdminCheck = gql`
  query AdminCheck {
    adminFeedbackSummary {
      total
    }
  }
`

export const AdminFeedbackSummary = gql`
  query AdminFeedbackSummary {
    adminFeedbackSummary {
      total
      open
      reviewed
      replied
    }
  }
`

export const AdminFeedbacks = gql`
  ${FEEDBACK_FIELDS}
  query AdminFeedbacks(
    $id: ID
    $status: FeedbackStatus
    $category: FeedbackCategory
    $email: String
    $first: Int
    $after: String
  ) {
    adminFeedbacks(
      id: $id
      status: $status
      category: $category
      email: $email
      first: $first
      after: $after
    ) {
      nextCursor
      items {
        ...FeedbackFields
      }
    }
  }
`

export const AdminUpdateFeedbackStatus = gql`
  ${FEEDBACK_FIELDS}
  mutation AdminUpdateFeedbackStatus($id: ID!, $status: FeedbackStatus!) {
    adminUpdateFeedbackStatus(id: $id, status: $status) {
      ...FeedbackFields
    }
  }
`

export const AdminFeedbackDraftReply = gql`
  query AdminFeedbackDraftReply($id: ID!) {
    adminFeedbackDraftReply(id: $id) {
      subject
      bodyText
      bodyHtml
    }
  }
`

/**
 * Announcements (BE-69). `dryRun: true` resolves the recipient count and
 * writes an audit row but sends nothing; `dryRun: false` sends.
 */
export const AdminSendSystemFlash = gql`
  mutation AdminSendSystemFlash($input: AdminSendSystemFlashInput!) {
    adminSendSystemFlash(input: $input) {
      dryRun
      recipientCount
      audit {
        id
      }
    }
  }
`

export const AdminOpsSummary = gql`
  query AdminOpsSummary($range: AdminOpsRange!) {
    adminOpsSummary(range: $range) {
      range
      dateFrom
      dateTo
      previousDateFrom
      previousDateTo
      newUsers {
        current
        previous
        percentChange
      }
      tasksCreated {
        current
        previous
        percentChange
      }
      workersRegistered {
        current
        previous
        percentChange
      }
      quotesSent {
        current
        previous
        percentChange
      }
      quotesAccepted {
        current
        previous
        percentChange
      }
      ordersOpened {
        current
        previous
        percentChange
      }
      jobsCompleted {
        current
        previous
        percentChange
      }
      reportsSubmitted {
        current
        previous
        percentChange
      }
      openReports
      hiddenTasks
      disabledUsers
      rightToWorkWaiting
      tasksByStatus {
        status
        count
      }
    }
  }
`

/** The counts beside the menu (FE-699). The range does not change them. */
export const AdminWaitingCounts = gql`
  query AdminWaitingCounts {
    adminOpsSummary(range: LAST_7_DAYS) {
      openReports
      rightToWorkWaiting
    }
    adminFeedbackSummary {
      open
    }
  }
`

/** What is waiting for a person: the counts, and the first few of each (FE-699). */
export const AdminWaiting = gql`
  ${REPORT_FIELDS}
  ${FEEDBACK_FIELDS}
  query AdminWaiting($first: Int!) {
    adminOpsSummary(range: LAST_7_DAYS) {
      openReports
      rightToWorkWaiting
    }
    adminFeedbackSummary {
      open
    }
    adminReports(status: OPEN, first: $first) {
      items {
        ...ReportFields
      }
    }
    adminUsers(rightToWorkWaiting: true, first: $first) {
      items {
        id
        email
        profile {
          name
        }
      }
    }
    adminFeedbacks(status: OPEN, first: $first) {
      items {
        ...FeedbackFields
      }
    }
  }
`

/** Category suggestions for the Tasks filter (categories are open text, BE-79). */
export const PopularTaskCategories = gql`
  query PopularTaskCategories($first: Int) {
    popularTaskCategories(first: $first)
  }
`

const AI_KEY_FIELDS = gql`
  fragment AiKeyFields on AdminAiKey {
    id
    name
    last4
    madeBy
    createdAt
    lastUsedAt
    revokedAt
    revokedBy
  }
`

/** Every AI key, newest first, revoked ones included (BE-165). */
export const AdminAiKeys = gql`
  query AdminAiKeys {
    adminAiKeys {
      ...AiKeyFields
    }
  }
  ${AI_KEY_FIELDS}
`

/** `key` is the whole key. This response is the only place it appears. */
export const AdminCreateAiKey = gql`
  mutation AdminCreateAiKey($name: String!) {
    adminCreateAiKey(name: $name) {
      key
      aiKey {
        ...AiKeyFields
      }
    }
  }
  ${AI_KEY_FIELDS}
`

export const AdminRevokeAiKey = gql`
  mutation AdminRevokeAiKey($id: ID!) {
    adminRevokeAiKey(id: $id) {
      ...AiKeyFields
    }
  }
  ${AI_KEY_FIELDS}
`

/**
 * The key this request was made with. The admin MCP sends it with an
 * assistant's key as the bearer value, to check the key (BE-165).
 */
export const AdminAiKeyCheck = gql`
  query AdminAiKeyCheck {
    adminAiKeyCheck {
      id
      name
    }
  }
`

const LLM_KEY_FIELDS = gql`
  fragment LlmKeyFields on AdminLlmKey {
    id
    provider
    label
    last4
    defaultModel
    isDefault
    addedBy
    createdAt
    replacedAt
    lastUsedAt
  }
`

/** The admins' own keys for AI providers, newest first (BE-174). Never the key itself. */
export const AdminLlmKeys = gql`
  query AdminLlmKeys {
    adminLlmKeys {
      ...LlmKeyFields
    }
  }
  ${LLM_KEY_FIELDS}
`

export const AdminAddLlmKey = gql`
  mutation AdminAddLlmKey($input: AdminAddLlmKeyInput!) {
    adminAddLlmKey(input: $input) {
      ...LlmKeyFields
    }
  }
  ${LLM_KEY_FIELDS}
`

export const AdminUpdateLlmKey = gql`
  mutation AdminUpdateLlmKey($id: ID!, $input: AdminUpdateLlmKeyInput!) {
    adminUpdateLlmKey(id: $id, input: $input) {
      ...LlmKeyFields
    }
  }
  ${LLM_KEY_FIELDS}
`

export const AdminReplaceLlmKey = gql`
  mutation AdminReplaceLlmKey($id: ID!, $key: String!) {
    adminReplaceLlmKey(id: $id, key: $key) {
      ...LlmKeyFields
    }
  }
  ${LLM_KEY_FIELDS}
`

export const AdminDeleteLlmKey = gql`
  mutation AdminDeleteLlmKey($id: ID!) {
    adminDeleteLlmKey(id: $id)
  }
`

/**
 * The key itself, for this app's own server only (`server/ai/llmKey`). The API
 * refuses it without the header that proves the caller is that server.
 */
export const AdminOpenLlmKey = gql`
  mutation AdminOpenLlmKey($id: ID!) {
    adminOpenLlmKey(id: $id) {
      key
      llmKey {
        id
        provider
        label
        defaultModel
      }
    }
  }
`

const ADMIN_DELETE_COUNTS = gql`
  fragment AdminDeleteCountsFields on AdminDeleteCounts {
    users
    workers
    tasks
    quotes
    orders
    quoteInvitations
    threads
    messages
    reviews
    reports
    feedbacks
    savedWorkers
    blocks
    pushTokens
  }
`

/** What a delete of test data would remove (BE-171). Changes nothing. */
export const AdminDeletePlan = gql`
  ${ADMIN_DELETE_COUNTS}
  query AdminDeletePlan($input: AdminDeleteInput!) {
    adminDeletePlan(input: $input) {
      userIds
      taskIds
      blockingTaskIds
      token
      counts {
        ...AdminDeleteCountsFields
      }
    }
  }
`

/** Deletes exactly the plan `token` stands for (BE-171). Cannot be undone. */
export const AdminDeleteForGood = gql`
  ${ADMIN_DELETE_COUNTS}
  mutation AdminDeleteForGood($input: AdminDeleteInput!, $token: String!) {
    adminDeleteForGood(input: $input, token: $token) {
      userIds
      taskIds
      storedFilesRemoved
      counts {
        ...AdminDeleteCountsFields
      }
    }
  }
`
