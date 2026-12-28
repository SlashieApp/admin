# Slashie Admin

Private ops panel for the Slashie marketplace. Google sign-in, a Home that opens on what needs a person, an inbox of reports, checks and feedback, tasks, people, task and user edits, how the work on Slashie is going, the wiki and the GitHub issues, all via Apollo `@admin` APIs ([BE-42](https://linear.app/slashie/issue/BE-42), [BE-43](https://linear.app/slashie/issue/BE-43), [BE-44](https://linear.app/slashie/issue/BE-44)).

Tickets: [FE-156](https://linear.app/slashie/issue/FE-156/admin-panel-all-tasks-on-login-task-dossier-user-searchmanagement), [FE-157](https://linear.app/slashie/issue/FE-157/admin-dashboard-weekly-report-posthog-on-detail-pages), [FE-158](https://linear.app/slashie/issue/FE-158/admin-ui-slashie-brand-charts-mobile-responsive-layout), [FE-160](https://linear.app/slashie/issue/FE-160/admin-panel-reports-inbox-all-reported-tasks), [FE-165](https://linear.app/slashie/issue/FE-165/admin-product-feedback-inbox-draft-reply), [FE-170](https://linear.app/slashie/issue/FE-170/admin-practical-dashboard-paginated-filterable-tables-full-bleed-shell), [FE-171](https://linear.app/slashie/issue/FE-171/admin-tasks-map-pins-area-browse-task-detail-tabs-live-links), [FE-203](https://linear.app/slashie/issue/FE-203/fix-admin-panel-api-out-of-sync-panel-too-old), [FE-385](https://linear.app/slashie/issue/FE-385) (task suspension, API [BE-108](https://linear.app/slashie/issue/BE-108)), [FE-699](https://linear.app/slashie/issue/FE-699) (opens on what needs a person), [BE-174](https://linear.app/slashie/issue/BE-174) (manual right to work check, AI agent).

## Stack

- Next.js 16 App Router + React 19
- Bun
- Apollo Client 4 against `NEXT_PUBLIC_GRAPHQL_URL/graphql`
- Google Identity Services (`@react-oauth/google`) → existing `loginWithMethod(GOOGLE)` mutation (same JWT cookie convention as `SlashieApp/web`)
- Cloudflare Workers, with [OpenNext](https://opennext.js.org/cloudflare)
- No secret of its own: what needs a key (AI, GitHub, PostHog) runs in the API

## Auth

1. Sign in with Google.
2. The Google ID token email is checked **before** calling Apollo. Anything that does not end with `@slashie.app` is sent to **Not an admin** and never exchanged for a marketplace JWT.
3. Allowed emails (primary: `admin@slashie.app`) call `loginWithMethod`, store the Apollo JWT in the `auth` cookie, and send `Authorization: Bearer <token>` on GraphQL requests.
4. Apollo still enforces `@admin` + Admin collection + `@slashie.app`.
5. Apollo links a Google login to an existing account only when that account's email is already verified. On `OAUTH_LINK_REQUIRES_VERIFIED_EMAIL` the login screen tells the admin to sign in on slashie.app with their password and verify the email once.
6. Google's button is as wide as the words above it (`src/components/GoogleSignIn.tsx` measures them; Google draws it 200 to 400 pixels wide). It is a script from Google: when that cannot be loaded, the page says so, with Try again.
7. When the panel opens it asks the API who is signed in (`src/lib/auth.tsx`). Only a refusal forgets the session (`isSessionOver` in `src/lib/session.ts`). After any other fault, such as no connection for a moment, the panel says that it could not check, with Try again.
8. Signing in opens the page that was opened first (`src/components/AuthGate.tsx`). It is kept in the tab's memory and never read from the address, so a link cannot choose where signing in leads. After logging out it is Home.

Add this app’s origin (local and `https://admin.slashie.app`) to the Google OAuth client’s **Authorized JavaScript origins**. Reusing the web client ID is fine.

## Nav

**Home | Inbox | Tasks | People**, then **Announcements | Reports | Wiki | Issues | AI keys**, and **Ask AI**, which opens the agent beside any page. The entries are in `src/lib/nav.ts`: a new page is one line there. `/` opens Home (an old link to `/` with task filters goes to the same filters on `/tasks`).

- **The menu** has its words where the window is wide, icons where it is not (with the words under them for a finger), and on a phone it is a bar at the foot with the four daily pages and **More**. A wide menu can be folded; the browser remembers it. When a new version of the panel is out, **Update** is in it (see [The installed app](#the-installed-app)).
- **Search** (Ctrl K, or ⌘ K) finds people by name, email or id, tasks by title or id, and the pages of the panel. It opens with what was opened last, kept in the tab's memory only (`src/components/QuickSearch.tsx`). Its field and its rows are `FindBox`, which `PersonPicker` also uses, to pick one person instead of opening them.
- **Inbox** is one list of what waits for a person (see [The Inbox](#the-inbox)). The number beside it is how many reports, right to work checks and feedback messages wait (`src/lib/waitingCounts.tsx`: asked again on every page change, after a saved status, and when the tab comes back after a minute).
- **Back on a phone** closes what lies over the page first, and leaves the page second (`src/lib/backStep.ts`).
- **Back from a task or a person** leads to where it was opened from: the Inbox, another task or person, or Home (`src/components/BackLink.tsx`). A list is as it was left: its filters, its order, its page and its place, with the opened row marked. The rows show at once and are read again. They are in the tab's memory only (`src/lib/listMemory.ts`), and logging out forgets them. After a link in a message, Back leads to the list.
- **An address with no page** says so, with a way to Home (`src/app/not-found.tsx`).
- **A page that breaks** says so in its own place, with Try again, and the menu stays (`src/app/error.tsx`). When what is round the pages breaks, `src/app/global-error.tsx` brings a page of its own. Both give the words of the fault, small, for whoever has to mend it.

`/tasks` is a list, or the same tasks on a Mapbox map (`view=map`). The filters of a list are in its address, so it can be shared. People covers workers too: Everyone, Workers or Not workers (`isWorker`). `/inbox`, `/inbox/reports`, `/checks` and `/feedback` are the Inbox, each on its own tab. `/reports`, `/wiki` and `/issues` are about [the work itself](#reports-wiki-and-issues). `/users/[id]` is [one person](#a-person), and `/tasks/[id]` [one task](#a-task). `/announcements` sends a Slashie announcement to chosen people or cohorts (`?to=<user id>` starts with that person). `/ai` is the panel's own AI agent. `/ai-keys` and `/ai/keys` are the two tabs of [AI keys](#ai-keys).

## The installed app

The panel can be installed on a phone or a computer. It then opens like an app, without the bars of a browser. On an iPhone: Share, then Add to Home Screen. On Android and on a computer: Install, in Chrome or Edge. In Safari on a Mac: File, then Add to Dock.

- **Its name, colours and icons** are in `src/app/manifest.ts`. The icons (`public/images/app-icon-*.png`) are `slashie-mark.svg` on the colour of the menu. The mark is smaller in the maskable ones, because Android cuts those to its own shape. The one with `apple` in its name is for an iPhone, which takes no SVG.
- **Nothing is kept on the phone.** `public/sw.js` does one thing: when a page cannot be opened without a connection it says "You are offline", with Try again. It stores no page, no answer from the API and nothing anyone typed, and its test holds it to that. It runs in the installed app only (`src/lib/offlineWorker.ts`), as a browser has a page of its own for this.
- **A new version:** an app can stay open for days and has no reload button. So the panel asks `/api/version` which build is live: when it opens, when someone comes back to it after a minute, and every half hour in view (`src/lib/newVersion.ts`). When that is another one, **Update** is in the menu, and on a phone behind **More**, which then has a green dot. It never loads by itself, as someone may be typing, and it asks first.
- **No push messages** yet.

## Look

The panel wears the shared Slashie look ([FE-714](https://linear.app/slashie/issue/FE-714)): Geist, flat cards with a hairline, fields with a label above and a line under the value, pill buttons. It is plain CSS, all in `src/app/globals.css`. The values at the top of that file are web's (`src/theme/chakraSystem.ts` and `src/theme/styles.ts` in `SlashieApp/web`): change them there first. What is different here is on purpose, because staff need speed more than polish:

- **Lists and small print are 13px**, and rows stay close together, so as many as possible are on one screen. A list is a table where its columns fit, and rows of two lines where they do not.
- **No wave.** The menu is dark and plain, with the open page as a raised row.
- **Green fills only what is pressed or marked:** a main button, a ticked box, a pin, the open page's small bar, this period in a chart. A card, a tab or a menu row is never filled green.
- **Charts:** green is this period, grey is the one before, and every chart has its numbers in a table under it. A chart is drawn for the width there is (`src/components/DashboardCharts.tsx`, our own SVG), so its words are never stretched. The sentence above it reads one day: the one under the pointer or the finger, or the one the arrow keys went to.
- **Finger or mouse:** what you press is at least 44px tall under a finger (a map pin is 32, so it does not take its neighbour's taps). Under a mouse it is 36, and 32 in a list.

How it fits every width ([FE-722](https://linear.app/slashie/issue/FE-722)):

- **Only the frame asks how wide the window is** (`@media`: the menu, the bar, Ask AI beside or over the page). Everything in a page asks how wide the page or its list is (`@container`), so it also has the right shape beside Ask AI. The code needs two of those widths; they are in `src/lib/frame.ts`.
- **A new width is where the words stop fitting**, in rem or em, never the size of a device. Try a page from 320 to 1920 wide: nothing may stick out, and it may not go back to a smaller shape as the window widens.
- **What lies over a page** is a `Layer` (`src/components/Layer.tsx`): a question, a menu, a form, a photo or the search. Use it for anything new: it keeps the focus, gives it back, closes with Escape, Back or a press outside, and is a sheet from the bottom on a phone. `ConfirmAction` is the question before a serious action.
- **A form about the page** is a `SideSheet` ([FE-725](https://linear.app/slashie/issue/FE-725)): at the right of a wide screen, so the page stays in view, and all of a phone. It asks before something typed is lost. Its fields are `FormField` and `TextField`, which say what is wrong under the field and give it the focus.
- **A part of a page** is a `Card`, with its facts in `Lines` or `Facts` and its rows in a `SmallList` or `Rows`. A long list shows ten rows and "Show all". The facts to know first are a `Strip` under the head.
- **The top of a page** is `Header`, on every page.
- **A list** is `DataTable` ([FE-723](https://linear.app/slashie/issue/FE-723)): one table in three shapes, by the width of the list. Two lines a row under 46rem, a table with the main columns from there, and with every column from 59rem. The styles move the same cells, and the parts have their table roles written out, because a table laid out as a grid is no table to some browsers. The whole row is the link.
- **A status** is a dot and a word (`StateWord`). The word always says it; the colours are in `src/lib/stateTone.ts`, the same for the pins on the map.
- **In high contrast** (`forced-colors`) the browser picks the colours. Whatever is marked by a colour, or drawn for one ground like the logo, has its own rule at the end of `globals.css`.

## Home

`/dashboard` ([FE-731](https://linear.app/slashie/issue/FE-731)) opens on what needs a person, and then says how Slashie is doing. The web server reads it (`src/server/home.ts`), each card on its own: a slow or failed one does not hold up the others, and a failure is said as a failure, with Try again, and never as 0.

- **Needs you** is the Inbox in short: the same lists, order and words (`src/lib/inboxPile.ts`, `src/lib/needsYou.ts`), with the six most urgent of all, or five on a phone. The row under them leads to what someone has seen and not finished.
- **How Slashie is doing** compares a period with the one before: the last 7 or 30 days with the days before them, this month with the same part of last month, and last month with the month before it (`src/lib/opsRange.ts`). The period is in the address (`?range=LAST_30_DAYS`). The old numbers stay, dimmed, until the new ones are there.
- **People on the website each day** has every day of the period, counted in London. A day without visitors is a 0. When the month before had no such day, it says so.
- **It keeps up:** when the counts in the menu change, or Ask AI has changed something, the page is read again by itself.

## The Inbox

Reports, right to work checks and feedback are one list with a tab for each kind and one for all of them ([FE-724](https://linear.app/slashie/issue/FE-724)). `/inbox`, `/inbox/reports`, `/checks` and `/feedback` are the same page (`src/components/Inbox.tsx`), so changing the tab asks nothing of the web server. What is shown is in the address, so it can be shared: `status`, `targetType`, `category` and `id`. The reports tab was `/reports` until December 2026: that address is now the progress page. The old list of waiting checks (`/users?rtw=waiting`) goes to `/checks`.

- **Due:** 1 working day for a report, 2 for a check, 10 for feedback (`src/lib/inbox.ts`), counted in London without weekends and bank holidays (`src/lib/workingDays.ts`). What is past its day comes first and is marked. A renewed check has a group of its own, "Date not known", because the API does not say when it was sent ([BE-186](https://linear.app/slashie/issue/BE-186)).
- **Waiting, seen, settled:** something seen and not finished (`REVIEWED`, with **Mark as reviewed** in the menu of an open item) has its own line under the list. Settled ones are under Show. The API has no list of recorded checks, so only those recorded in this visit are there.
- **Side by side** where the page has 49.5rem. In a narrower page the open item has all of it, with Back and the item before and after. Its buttons stay at the foot in both.
- **After an action** the next item opens, and Undo stays for 8 seconds. A recorded check cannot be taken back, so it asks first.
- **Keys:** J and K go through the list, R and D press the two buttons of a report or a message, Z undoes. They can be turned off, and they do nothing while someone types.
- **When one kind fails to load**, the Inbox says which, with Try again, and shows the others. It reads up to 1,000 of each and says so when there are more.
- **What was typed** for an item, such as a reply or a date, is kept in the tab's memory until it is used (`src/lib/inboxDrafts.ts`, `useDraft`). Logging out forgets it.

## A person

`/users/[id]` ([FE-725](https://linear.app/slashie/issue/FE-725)) shows what waits for us first, then everything about them.

- **First** comes a red notice when the account is disabled, an amber one when they asked for it to be deleted, and a right to work check that waits. That check has the same steps as in the Inbox (`src/components/CheckSteps.tsx`), and a date typed in one is there in the other.
- **Tabs:** Tasks, Quotes, Reviews, Reports and Activity, with how many there are. The tab is in the address (`?tab=quotes`), so Back from a task returns to it. Quotes, reviews and reports are read apart from the rest: when one of them fails, its tab says so with Try again. The API gives the newest 100 quotes and leaves hidden reviews out ([BE-187](https://linear.app/slashie/issue/BE-187)).
- **Edit** sends only what was changed (`src/lib/userInput.ts`). An emptied name or number is sent as an empty text, which clears it. The API passes over `null`. With a new number the Phone verified tick goes, as in the API, until someone ticks it again.
- **The menu with three dots** has the rest: Slashie Pro, an announcement to them, Ask AI about them, their ids to copy, and Disable or Re-enable.
- **After a change** the page reads the person again, so their tasks show at once that they are suspended or no longer are.

## A task

`/tasks/[id]` ([FE-726](https://linear.app/slashie/issue/FE-726)) shows how the task stands, what was asked, and all that came of it, on one page.

- **First** come six facts side by side: status, budget, when, where, payment and who posted it. When the task is suspended, a red notice over them says why.
- **Photos** are read apart from the rest (`AdminTaskPhotos`), because the API asks the file storage for them, which can fail. Each opens large, and the arrow keys go to the next.
- **A booking** has a bar with the four steps of the website, by the rules of its `bookingProgress.ts` (`src/lib/bookingSteps.ts`): change them there first. The API gives the invoice of a booking, and whether the worker is on the way, only to the two people on it. So the bar and those times are read from the task's log.
- **What happened** is what Messages said and the task's log, newest first, with who did it and who was told. Chat messages are not in it.
- **Edit** sends only what was changed (`src/lib/taskInput.ts`), so it does not put back what the customer changed in the meantime. What is wrong is said at its field, also when the API finds it. A new status leaves the quotes and bookings as they are, and nobody is told.
- **Old links** still work. The page had tabs once: `?tab=quotes` and `?tab=activity` go to that part, and `?tab=admin` opens the form. The address is then the task's own.

## Reports, Wiki and Issues

Three pages to read, about the work on Slashie itself. The API reads them from GitHub with its own tokens and keeps each answer for a few minutes, so a page says when it was read. Nothing can be changed here. When GitHub does not answer, or its token is missing, the page says so (`src/lib/githubErrors.ts`).

- **Reports** (`/reports`, `ProgressReports.tsx`) is a card for each page in the wiki's `06-Progress/`: how it stands, what is blocked, what is happening now and next, and how many of its boxes are ticked. The ones in trouble come first. A page nobody touched lately says so.
- **This week**, on top of it (`WeeklyAnalysisCard.tsx`), is what an AI makes of those pages: a summary, what to do first and what could go wrong. The API writes it once a week. **Write it again** asks for a new one, which takes a minute or two, and the page looks again by itself until it is there (`useWeeklyAnalysis.ts`).
- **Wiki** (`/wiki`, `Wiki.tsx`) has the pages of the wiki, and of marketing on its own tab: the folders, a search through the words, and the open page. Which page is open is in the address (`?path=`), and `?page=NAME` finds one by its name, as a `[[link]]` does. The page is Obsidian's kind of Markdown (`src/lib/wikiMarkdown.ts`): the lines at its top are pills, and callouts, `[[links]]`, `==marked==` words and ticked boxes look as they do there. A link to a page that is gone is dotted and leads nowhere. HTML in a page is left out, and a picture is a link to GitHub, as the repository is private.
- **Issues** (`/issues`, `Issues.tsx`) has the issues of every repository, as a board with a column for each state, or as a list (`view=list`). The state comes from the `status:` label. The filters are repository, label, assignee and state, and are in the address. Closed ones stay for 30 days. An issue opens on GitHub.

## AI keys

Two kinds of key on one page with a tab for each ([FE-730](https://linear.app/slashie/issue/FE-730)). Each tab has its own address, and changing it asks nothing of the web server (`src/components/AiKeys.tsx`).

- **Outside assistants** (`/ai-keys`, BE-165, FE-658, `OutsideKeys.tsx`): keys Slashie gives out, so an assistant outside the panel can use the [admin MCP](docs/admin-mcp.md) at `https://api.slashie.app/mcp`. A signed-in admin names a key (1 to 60 characters), confirms, and sees it once, with **Copy key**. It is kept in the page's memory only, until **Done** or another page: never in the browser's storage, a log or an address. Revoking asks first and is final. A revoked key stays in the list, under the ones that work, with when and by whom. Beside the list: what a key can do, what it cannot, and how an assistant uses it.
- **Ask AI** (`/ai/keys`, BE-174, `ai/ProviderKeys.tsx`): Slashie's own keys at AI providers, which Ask AI runs on. After a key is added its default model is asked for next, from the provider's own list. A model's id can be typed when the list does not have it. Edit, Replace key, Make default and Delete are in the menu of each key. When the default key is deleted, the API makes the newest of the others the default. The key itself is never shown again, only its last 4 characters. The API stores a key without trying it: one that does not work shows when its models are asked for.
- **When the answer to a new key gets lost**, it can be there all the same. So the form says that, and the list is read again.

## GraphQL

Operations live in `src/graphql/operations.ts`, one per screen, matching the live Apollo schema. There are no fallback queries: if an `@admin` field is missing or changed, the screen shows the API error. Fix the operation or open an issue in `apollo`; do not work around it in the panel.

`schema/admin.graphql` is a committed snapshot of the live SDL (`${NEXT_PUBLIC_GRAPHQL_URL}/schema` with `X-Schema-Token`). `bun run codegen` uses the live SDL when `SCHEMA_ACCESS_TOKEN` is set, otherwise the snapshot. `src/graphql/operations.test.ts` validates every operation against the snapshot, so refresh it whenever apollo changes:

```bash
set -a; source .env; set +a
curl -sf -H "X-Schema-Token: $SCHEMA_ACCESS_TOKEN" "$NEXT_PUBLIC_GRAPHQL_URL/schema" -o schema/admin.graphql
bun run codegen && bun run test
```

| Operation | Used by |
| --- | --- |
| `adminTasks(filter: AdminTaskFilter, first, after): TaskPage` | Tasks table + map (filter `suspended`) |
| `adminTask(id): AdminTaskDossier` | One task: `AdminTask` (task, poster, workers, quotes, orders, activity) and `AdminTaskPhotos` |
| `adminUsers(search, id, disabled, isWorker, createdAfter, createdBefore, first, after): UserPage` | People, and one person: `AdminUserDetail` (with `tasksPosted`) and `AdminWorkerWork` (the quotes and reviews of a worker) |
| `adminOpsSummary(range): AdminOpsSummary` | Home: How Slashie is doing, and Right now (`hiddenTasks` is shown as "Suspended by Slashie") |
| `AdminWaitingCounts` (`adminOpsSummary`, `adminFeedbackSummary`) | The counts in the menu. **Needs you** on Home reads the lists of the Inbox: `adminReports`, `adminUsers` and `adminFeedbacks` |
| `AdminFindPeople`, `AdminFindTasks` (`adminUsers`, `adminTasks`, five of each) | Search |
| `popularTaskCategories(first)` | Category suggestions on the Tasks filter |
| `adminUpdateTask`, `adminUpdateUser` | Task and user edits (`adminUpdateTask` never sends `hidden`; the budget is sent as `unit` and `customUnit`, the accepted payment methods as `paymentMethods`) |
| `adminSetTaskSuspended(id, suspended): Task` | Suspend task / Unsuspend task on the task's page and in the Inbox, after a confirm step |
| `adminSetUserDisabled(id, disabled): User` | Disable / Re-enable user on user detail, after a confirm step. Disabling also suspends every task the user posted and freezes their quotes and bookings; re-enabling lifts that, but not tasks Slashie suspended directly |
| `adminReports(id, status, targetType, about, first, after): ReportPage` / `adminUpdateReportStatus` | The Inbox: reports. The reports about one person (`about`) on their page |
| `AdminReportedPerson`, `AdminReviewPeople` (`adminUsers`), `adminReview(id)`, `adminHideReview(id)`, `adminShowReview(id)` | The Inbox: who or what a report is about, and hiding a reported review or showing it again |
| `AdminWorkerCheck` (`adminUsers(id)`) | The Inbox: the open check of one worker. Only this and the worker's own page read the share code and the date of birth |
| `adminFeedbacks(id, status, category, first, after)`, `adminUpdateFeedbackStatus`, `adminFeedbackDraftReply` (query) | The Inbox: feedback |
| `adminSendSystemFlash(input): AdminSendSystemFlashPayload` | Announcements: Check recipients (`dryRun: true`), then Send (`dryRun: false`) after a confirm step |
| `adminAiKeys`, `adminCreateAiKey(name)`, `adminRevokeAiKey(id)` | AI keys, Outside assistants: list, make (the key comes back once), revoke for good. Signed-in admins only |
| `adminRecordRightToWorkCheck(userId, passed, method, expiresAt, recheckAt)` | Right to work, in the Inbox and on user detail: Passed or Failed, for a share code or a passport |
| `adminLlmKeys`, `adminAddLlmKey`, `adminUpdateLlmKey`, `adminReplaceLlmKey`, `adminDeleteLlmKey` | AI keys, Ask AI: list, add, edit or make default, replace, delete. Never returns a key |
| `adminWebsiteStats(range)` | Home: people on the website and the visits of each day |
| `adminPersonAnalytics(userId, email)`, `adminTaskAnalytics(taskId)` | What one person did on the website, and what was done on one task |
| `adminProgress` | Reports: the progress pages |
| `adminWeeklyAnalysis`, `adminRefreshWeeklyAnalysis` | Reports: This week, and Write it again |
| `adminWikiTree(repo)`, `adminWikiFile(repo, path)`, `adminWikiSearch(repo, query)` | Wiki |
| `adminIssueBoard` | Issues. The filters work on this one answer |

Every list filter is sent to the API and lists page with `after` / `nextCursor`. Column sort orders the fetched page only. The panel has no filter the API cannot apply.

Filters apply as you choose them, with no Apply button (`src/components/FilterToolbar.tsx`). A typed field waits for a short pause, or Enter. Each filter is a button that opens its choices, says what is on, and has a cross to take that off. A page with less room than they need (49.5rem) has one round button instead, with all of them in a sheet from the foot, and small tags for what is on. Typing on in one field is one step for Back, and so is one visit to the sheet. The old rows stay, dimmed, until the new ones arrive, and a list that fails to load says so with Try again.

- **Tasks**: search, status (`DRAFT | OPEN | AWARDED | CANCELLED`), suspended (Any / Yes / No, sent as `AdminTaskFilter.suspended`, for any reason; URL `suspended=1|0`), category (one open-text category; suggestions from `popularTaskCategories`, since tasks carry 1 to 10 free-text `categories`), poster (`posterSearch`), budget min/max/type, created date range, and one area of the map (`bbox`). On the map (`view=map`, the 100 newest tasks at once) the list is beside it where both have room. It follows the map only when someone presses **Search this area**, never by itself. Job completion lives on `Order.status`, not the task.
- **Task description** (FE-721): stored as a little HTML, shown and edited as words (`src/lib/taskDescription.ts`). The edit form sends it only when its words changed, so saving another field keeps the bold and the lists.
- **Suspension** (BE-108): a task is suspended by Slashie (`Task.suspension.bySlashie`, set with `adminSetTaskSuspended`) and/or because the poster's account is disabled (`posterSuspended`, set by `adminSetUserDisabled`). Both can apply at once and each is lifted on its own, so Unsuspend task only lifts the Slashie one. A suspended task is frozen, not deleted: it leaves search and its quotes and bookings stop moving until it is lifted. The Tasks list says so in the status ("Open, suspended"), with a mark on a poster whose account is disabled, and the task's page says why on top. An account is called disabled, and a task suspended. `Task.hidden`, `AdminTaskFilter.hidden` and `AdminUpdateTaskInput.hidden` are deprecated aliases of the Slashie suspension and are not used; `operations.test.ts` fails if an operation selects a deprecated field. `Order.counterpartySuspension` is viewer-relative and not read here.
- **The bookings, quotes and log of a task**: a booking is `ACTIVE | RESCHEDULING | CANCEL_REQUESTED | CONFLICT | COMPLETED | CANCELLED`, with its time, a request that waits with the times proposed, the times it was moved, and when it closed. A reopened task keeps its cancelled booking next to the new one, so they are listed newest first. A quote has an Account disabled pill when its worker's account is (`Quote.workerSuspended`). The log is Messages flashes (`FLASH`, with `visibleToUserIds`) plus the task timeline (`TIMELINE`, one row per event that raised no flash). `src/lib/dossier.ts` puts its rows in words: `TASK_UPDATED` lists the changed fields, `TASK_SUSPENDED` gives the reason, and `TASK_UNSUSPENDED` says which suspension was lifted.
- **Reports**: status and target type (`TASK | WORKER | USER | REVIEW | MESSAGE`). **Resolve** saves `ACTIONED` (shown as Resolved), **Dismiss** saves `DISMISSED`, **Reopen** saves `OPEN`. Each saves at once and offers Undo for 8 seconds. They only change the report: nobody is told, and nothing is removed or suspended. The open report shows what it is about, with the action that fits: disable the person, suspend the task, or hide the review. Each asks first, and each can be taken back. A review its author took back cannot be shown again from here. A reported message shows its text (`targetLabel`, 2,000 characters at most), and not who wrote it, which the API does not say.
- **Feedback**: status and category. A changed status saves at once and offers Undo. An open message loads `adminFeedbackDraftReply` (a subject and a message to change, to copy or to open in an email app). The panel does not send the reply.
- **Announcements** (BE-69, FE-611, [FE-729](https://linear.app/slashie/issue/FE-729)): a title (120), a message (500) and an optional https picture, for people picked by name, for user ids that are pasted (200 people in all, named one by one), for cohorts (`AdminCohortKey`), or for any of these together. It lands in each person's Slashie thread in Messages, with a push. There is no send-to-everyone: an empty audience is rejected by the page and by the API. Sending is two steps on one button. **Check recipients** runs the mutation with `dryRun: true`, which sends nothing and returns the count and an audit id. The button then says **Send to N people**, but only while the form still matches that check and the count is above 0, and it asks once more first. If a send gets no answer, or breaks off with an error that is not a refusal, the page says that it may have gone out and asks for a new check: the API sends to one person after another, so some may have it already. What is typed is kept in the tab's memory while another page is open, and let go when the send starts. The card beside the form is the one Messages draws on the website and in the app: change them together. This is the only place announcements are sent from; the web app has no admin pages. `announcement.test.ts` fails when the API gains a cohort the page does not list.
- **Right to work** (FE-646, FE-662, BE-174): a worker sends a share code, or asks for a manual check of a British or Irish passport. The Checks tab of the Inbox and the first card on the worker's page say which one waits. **Passed** and **Failed** each ask first. A passport check needs no code, no end date and no request: it can be recorded directly when nothing waits. No photo, copy or number of a passport is kept.

## PostHog

The website's numbers on Home, and the analytics of each task and person, come from PostHog through the API (`adminWebsiteStats`, `adminPersonAnalytics`, `adminTaskAnalytics`). The personal API key is a setting of the API, and this panel never sees it.

They count only people who accept analytics. The phone app uses other event names for most things (it shares `apple_login_success`, `job_done_success` and `order_confirm_success`), so Home says that most of what people do there is not counted yet. Task analytics match `properties.task_id` (live) and `properties.taskId`. User analytics use `distinct_id` = user id, then email.

## Admin MCP

The MCP for assistants outside the panel runs in the API, at `https://api.slashie.app/mcp`. Its keys are made on the **AI keys** page (`/ai-keys`). More in [docs/admin-mcp.md](docs/admin-mcp.md).

## Ask AI

An AI agent inside the panel ([BE-174](https://linear.app/slashie/issue/BE-174)): **Ask AI** beside any page, or `/ai` for a page to itself. It runs in the API (`/ai/*`) and uses the admin MCP's tools, on the admins' own keys from AI providers (`/ai/keys`). Lookups run by themselves. Every change waits on a card until an admin clicks Confirm.

It names the person, task, report, check or feedback message that is open, and has a question ready for it. What is open goes along with a question by its id, and one press on the x takes that away. A question that is ready is sent only when it is pressed. **Analyse worker application** on a worker's page asks at once. Details are in [docs/ai-agent.md](docs/ai-agent.md).

## Env

Copy `.env.example` to `.env.local`:

| Variable | Required | Notes |
| --- | --- | --- |
| `NEXT_PUBLIC_GRAPHQL_URL` | yes | Apollo origin, no trailing slash. Client calls `${url}/graphql`. Default in code: `https://api.slashie.app`. |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | yes | GIS client ID. |
| `SCHEMA_ACCESS_TOKEN` | on your own machine, for live codegen | Sent as `X-Schema-Token` when fetching the live SDL (`/schema`). Local `schema/admin.graphql` is used when unset. |
| `NEXT_PUBLIC_APP_URL` | no | Public Slashie origin for live task links. Defaults to `https://slashie.app`. |
| `NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN` | for Tasks map | Same Mapbox token as `SlashieApp/web`. Map shows a placeholder without it. |
| `NEXT_PUBLIC_MAPBOX_STYLE_LIGHT` | no | Defaults to `mapbox://styles/mapbox/streets-v12`. |

The panel has no secret. On Cloudflare each `NEXT_PUBLIC_` value is a **build variable**: the build writes it into the panel, so a change needs a new build.

## Run

```bash
bun install
cp .env.example .env.local
# fill NEXT_PUBLIC_GOOGLE_CLIENT_ID (+ GRAPHQL URL if not prod)
# fill NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN for the Tasks pin map
bun run codegen
bun run dev
```

```bash
bun run test
bun run typecheck
bun run lint
bun run build
```

`bun run preview` builds the Worker and runs it on your own machine, as Cloudflare would.

## Deploy (Cloudflare Workers)

The Worker is `slashie-admin` (`wrangler.jsonc`), at `admin.slashie.app`. A push to `main` builds and deploys it through Workers Builds:

| Setting | Value |
| --- | --- |
| Build command | `npx opennextjs-cloudflare build` |
| Deploy command | `npx opennextjs-cloudflare deploy` |
| Build variables | The `NEXT_PUBLIC_` values above |
| Variables and secrets of the Worker | None |

- **Deploy with that command, not with `wrangler deploy`.** It also puts the pages made at build time into the Worker's files. Without them each page is made again on every request.
- **No page may count on `revalidate`:** those files change with a deploy only (`open-next.config.ts`).
- **Security headers** for every page are in `next.config.ts`. No other site can show the panel in a frame.
- The custom domain is set in the Cloudflare dashboard. The Worker has no `workers.dev` address.
- Its address has to be in the Google OAuth client's authorized JavaScript origins, or nobody can sign in.
