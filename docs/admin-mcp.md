# Admin MCP

Remote MCP for an assistant (Ryan’s assistants). It can do what this admin panel can do, and nothing else. Every tool calls the same Apollo operations as the panel (`src/graphql/operations.ts`) or, for the Analytics sections, the same server-side PostHog queries.

The panel's own AI agent uses the same tools, with a stricter rule: every write tool waits for a click ([ai-agent.md](ai-agent.md)).

## Endpoint

`POST /api/mcp`

Streamable HTTP, answered with one JSON object per request. There is no session and no event stream, so it can run on Vercel’s serverless functions. `GET` and `DELETE` are `405`. A request that includes an `Origin` header is refused, so a browser page cannot call it.

Production: `https://admin.slashie.app/api/mcp` (Vercel project `admin`, custom domain). The `*.vercel.app` hostnames for that project sit behind Vercel SSO, so assistants should use the custom domain. The MCP does not use Google sign-in.

```json
{
  "mcpServers": {
    "slashie-admin": {
      "type": "http",
      "url": "https://admin.slashie.app/api/mcp",
      "headers": {
        "Authorization": "Bearer ${SLASHIE_ADMIN_AI_KEY}"
      }
    }
  }
}
```

## AI keys

Every request needs an AI key, sent as `Authorization: Bearer <key>`. The key goes in the header only, never in the address or the body.

- **Making a key.** A signed-in admin makes one on the AI keys page (`/ai-keys`, **Outside assistants**): name it, confirm, and copy it. The key is shown once. Apollo stores only a hash of it (apollo `docs/admin-api.md`, "AI keys"), and this app stores nothing: no key in the browser, a log, an address or a Vercel setting.
- **Checking a key.** On every request this server asks Apollo whether the key works (`adminAiKeyCheck`). A missing, wrong or revoked key gets `401`, each the same way. A key whose maker is no longer an active admin gets `401` too. If Apollo cannot be asked, the request gets `503` and nothing runs.
- **What a key can do.** Everything the panel can, through the tools below, and nothing more. Tool calls go to Apollo with the assistant's own key, so Apollo checks it again on each call. The one public read (`list_task_categories`) is sent with no credential.
- **What a key cannot do.** It cannot make, list or revoke keys: the MCP has no such tool, and Apollo refuses a key on those operations. It cannot act as its maker's own marketplace account either.
- **How long it lasts.** Until it is revoked on the AI keys page. It does not depend on any admin's sign-in, so a sign-out, a password change or an expired session change nothing. Revoking is final, and the assistant is refused from its next request.
- **What is recorded.** Apollo records each change made with a key as `AI key <name>, made by <email>`, and when each key was last used.

## Env

The MCP needs no setting of its own. `NEXT_PUBLIC_GRAPHQL_URL` says where Apollo is, as for the panel.

`ADMIN_MCP_TOKEN` (the old shared secret) and `ADMIN_GRAPHQL_TOKEN` (a copied admin sign-in) are no longer read. A request that sends the old shared secret gets `401`. Remove both from the Vercel project.

`POSTHOG_PERSONAL_API_KEY` and `POSTHOG_PROJECT_ID` are the existing analytics settings. When they are unset, the analytics tools report `configured: false`, as the panel does.

## Tools

Read:

| Tool | Panel control |
| --- | --- |
| `ops_summary` | The numbers on Home: `adminOpsSummary`, and from PostHog the totals and the visitors of each day (`dau`), each day with the one it is compared with (`before`). `hiddenTasks` is “Suspended by Slashie”. |
| `list_tasks` | Tasks table filters (`adminTasks`). Newest first. Each task has `budget { amount currency unit customUnit }` (null for an open budget) and `paymentMethods`. |
| `get_task` | Task dossier: task, poster, workers, quotes, bookings, activity, and the live public URL. |
| `list_task_categories` | Category suggestions (`popularTaskCategories`). |
| `list_users` | Users table. Workers are `isWorker: true`. `rightToWorkWaiting: true` is the waiting list for a right to work check, longest wait first; `pendingMethod` says which kind waits. |
| `get_user` | User page, including worker profile, Slashie Pro, and tasks posted. For a worker it adds how finished the profile is (`publishState`, `profileGaps`) and the checks: the right to work `status`, `method` and `pendingMethod`, tax details, and what is `missing`. |
| `get_worker_history` | No panel control. A worker's quotes (every status, each with its task), finished jobs and public reviews, newest first (`worker.adminQuotes`, `completedJobs`, `reviews`). `first` is how many of each. |
| `list_reports` | Reports inbox. Lists every type unless you pass one `targetType`. `id` reads one report. `about` is a user id: only reports about that person and what they posted or wrote. |
| `feedback_summary` | Feedback counts. |
| `list_feedback` | Feedback inbox. `id` reads one message. `email` narrows it to one address. |
| `feedback_draft_reply` | Draft reply text. Does not send it. |
| `task_analytics` | Task page Analytics (PostHog). |
| `user_analytics` | User page Analytics (PostHog). Pass the email too when you have it. |
| `delete_plan` | No panel control. What `delete_for_good` would remove (`adminDeletePlan`): every account and task that would go, a count per kind of record, `blockingTaskIds` and a `token`. Changes nothing. |

Write:

| Tool | Panel control | Confirm |
| --- | --- | --- |
| `update_task` | Task edit (`adminUpdateTask`). Fields you omit stay as they are. No `hidden`. `budget` takes `amount`, `currency` and `unit` (`TOTAL`, `PER_HOUR`, `PER_DAY`, `PER_WEEK`, `PER_VISIT`, `PER_ITEM`, `CUSTOM`), plus `customUnit` with `CUSTOM`. `paymentMethods` replaces the whole list a task accepts (`CASH`, `BANK_TRANSFER`, `CARD`; at least one). The older `budget.type` and `budget.paymentMethod` are refused. | No |
| `set_task_suspended` | Suspend task / Unsuspend task. Freezes quotes and bookings; does not delete the task. Unsuspend lifts only Slashie’s suspension. | `confirm: true` |
| `update_user` | User edit (`adminUpdateUser`): name, contact number, email verified, phone verified. Fields you omit stay as they are. An empty name or contact number clears it. Another number, or an empty one, is no longer verified. | No |
| `set_user_disabled` | Disable user / Re-enable user. Disabling suspends every task they posted and freezes their quotes and bookings. Does not delete the account. | `confirm: true` |
| `set_worker_pro` | Give Slashie Pro (`adminSetWorkerPro`). Lengths match the user page: `1m`, `3m`, `6m`, `1y`, `date`, `never`. Stripe is not touched. Pass the user id. | `confirm: true` |
| `end_worker_pro` | End Slashie Pro now. Stripe is not touched. | `confirm: true` |
| `record_right_to_work` | Passed or Failed for a right to work check a person has done (`adminRecordRightToWorkCheck`). `method` is `SHARE_CODE` (a code must be waiting) or `MANUAL_PASSPORT` (a British or Irish passport; asked for, or recorded directly when nothing waits). `endsOn` and `recheckOn` are for a time-limited right only. | `confirm: true` |
| `update_report_status` | Report status: `OPEN`, `REVIEWED`, `ACTIONED` (Resolved in the panel), `DISMISSED`. Does not delete the report or its target. | No |
| `update_feedback_status` | Feedback status: `OPEN`, `REVIEWED`, `REPLIED`, `DISMISSED`. Does not send email. | No |
| `delete_for_good` | No panel control. Deletes exactly the plan `delete_plan` showed (`adminDeleteForGood`), for good. Needs the plan's `token`. | `confirm: true` |
| `send_announcement` | Announcements. `dryRun` defaults to true (nothing is sent; an audit row is still written). A live send needs `dryRun: false` and `confirm: true`. There is no send-to-everyone. A live send checks the recipient count first and sends only when it is above 0. If a live send errors or times out, do not send it again blindly. | `confirm: true` to send |

Quotes and bookings are readable on `get_task`, and a worker's quotes and finished jobs on `get_worker_history`. The panel has no control that edits them or changes settings, so the MCP does not either.

### Right to work

- **Never returned:** a worker's share code and date of birth. A person does that check at the panel. The tools say how it is checked, where it stands, and whether tax details and a date of birth are on file.
- **An assistant never decides a result.** `record_right_to_work` writes down what a person checked: a code on gov.uk, or a passport they have seen.

### Deleting test data

`delete_plan` and `delete_for_good` have no panel control. They are for test accounts and test tasks, not for a person's own erase request.

1. Call `delete_plan` with the account ids and task ids. Nothing changes. Show the person the plan.
2. Only when they say yes to that plan, call `delete_for_good` with the same ids, the plan's `token` and `confirm: true`.

The API deletes only when the token still matches the plan, so a plan that changed in between is refused (`DELETE_PLAN_CHANGED`). Staff accounts are refused. A plan with `blockingTaskIds` cannot run until those tasks are added or the account is dropped. Nothing is added to the blocked contacts, and Stripe, PostHog and Apple are not touched. It cannot be undone.
