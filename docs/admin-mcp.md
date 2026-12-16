# Admin MCP

Remote MCP for an assistant (Ryan’s assistants). It can do what this admin panel can do, and nothing else. Every tool calls the same Apollo operations as the panel (`src/graphql/operations.ts`) or, for the Analytics sections, the same server-side PostHog queries.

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
        "Authorization": "Bearer ${ADMIN_MCP_TOKEN}"
      }
    }
  }
}
```

## Env

| Variable | Role |
| --- | --- |
| `ADMIN_MCP_TOKEN` | Shared secret. Send `Authorization: Bearer <value>` on every request. Compared in constant time. If it is unset, every request is rejected. This is not a marketplace JWT. |
| `ADMIN_GRAPHQL_TOKEN` | Admin session JWT forwarded to Apollo as `Authorization: Bearer`. Use the raw `auth` cookie value from a signed-in `@slashie.app` admin (a leading `Bearer ` is stripped). Apollo’s `@admin` rules still apply: verified `@slashie.app` email, Admin collection, active row. If this is unset, tools that call Apollo fail closed. |

Set both on the Vercel project (Production and Preview). Do not commit either value.

`POSTHOG_PERSONAL_API_KEY` and `POSTHOG_PROJECT_ID` are the existing analytics settings. When they are unset, the analytics tools report `configured: false`, as the panel does.

## Tools

Read:

| Tool | Panel control |
| --- | --- |
| `ops_summary` | Dashboard `adminOpsSummary`, plus the dashboard’s PostHog totals. `hiddenTasks` is “Suspended by Slashie”. |
| `list_tasks` | Tasks table filters (`adminTasks`). Newest first. |
| `get_task` | Task dossier: task, poster, workers, quotes, bookings, activity, and the live public URL. |
| `list_task_categories` | Category suggestions (`popularTaskCategories`). |
| `list_users` | Users table. Workers are `isWorker: true`. |
| `get_user` | User page, including worker profile, Slashie Pro, and tasks posted. |
| `list_reports` | Reports inbox. Default target type is `TASK`. |
| `feedback_summary` | Feedback counts. |
| `list_feedback` | Feedback inbox. |
| `feedback_draft_reply` | Draft reply text. Does not send it. |
| `task_analytics` | Task page Analytics (PostHog). |
| `user_analytics` | User page Analytics (PostHog). Pass the email too when you have it. |

Write:

| Tool | Panel control | Confirm |
| --- | --- | --- |
| `update_task` | God-mode task edit (`adminUpdateTask`). Fields you omit stay as they are. No `hidden`. | No |
| `set_task_suspended` | Suspend task / Unsuspend task. Freezes quotes and bookings; does not delete the task. Unsuspend lifts only Slashie’s suspension. | `confirm: true` |
| `update_user` | God-mode user edit (`adminUpdateUser`): name, contact number, email verified, phone verified. | No |
| `set_user_disabled` | Disable user / Re-enable user. Disabling suspends every task they posted and freezes their quotes and bookings. Does not delete the account. | `confirm: true` |
| `set_worker_pro` | Give Slashie Pro (`adminSetWorkerPro`). Lengths match the user page: `1m`, `3m`, `6m`, `1y`, `date`, `never`. Stripe is not touched. Pass the user id. | `confirm: true` |
| `end_worker_pro` | End Slashie Pro now. Stripe is not touched. | `confirm: true` |
| `update_report_status` | Report status: `OPEN`, `REVIEWED`, `ACTIONED`, `DISMISSED`. Does not delete the report or its target. | No |
| `update_feedback_status` | Feedback status: `OPEN`, `REVIEWED`, `REPLIED`, `DISMISSED`. Does not send email. | No |
| `send_announcement` | Announcements. `dryRun` defaults to true (nothing is sent; an audit row is still written). A live send needs `dryRun: false` and `confirm: true`. There is no send-to-everyone. A live send checks the recipient count first and sends only when it is above 0. If a live send errors or times out, do not send it again blindly. | `confirm: true` to send |

Quotes and bookings are readable on `get_task` only. The panel has no control that edits them, changes settings, or deletes a user, task, report, or feedback item, so the MCP does not either.

## What Apollo does not provide

`@admin` authorizes a user JWT for a verified `@slashie.app` account linked on an active Admin row. There is no service account and no non-expiring machine token in the schema. `ADMIN_GRAPHQL_TOKEN` has to be that user JWT. A password change or reset ends sessions issued before then (`sessionsValidFrom`), and the MCP calls start failing until the env value is replaced. A long-lived admin credential would have to be added in Apollo; this app does not work around that.
