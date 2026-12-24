# Ask AI, the panel's AI agent

The AI agent inside the panel ([BE-174](https://linear.app/slashie/issue/BE-174)). An admin asks it something, it looks things up with the [admin MCP](admin-mcp.md)'s own tools, and it changes nothing without a click. It runs on the admins' own keys from AI providers.

Two kinds of key, do not mix them up:

| | On the AI keys page | What it is for |
| --- | --- | --- |
| **Provider keys** | The Ask AI tab, `/ai/keys` | Slashie's keys at Anthropic, OpenAI, Google Gemini, xAI or OpenRouter. The agent in this panel runs on them. |
| **AI keys** | The Outside assistants tab, `/ai-keys` | Keys Slashie gives out, so an assistant outside the panel can use the admin MCP. |

## Where it is

- **Ask AI** in the menu (the sparkle in the header on a phone) opens the agent in a drawer: beside the page from 72em, over it below that. `/ai` shows the same chat with a page to itself.
- The key and the model are picked above the chat and can change in the middle of it.
- **New chat** keeps the one before until something is asked: **Back to the last chat**.

## What is open, and the questions that are ready

- **It says what is open.** A person, a task, and an open report, check or feedback message in the Inbox say what they are with `useAskAbout` (`src/lib/ai/agent.tsx`). Above the field stands "About this task: …", and with a question its id goes along, never its name. On any other page the page's address goes along.
- **The x takes it away.** Then only the day goes along with a question, not the address either, until one opens something else or asks about it again. On `/ai` nothing is open, so there it is always only the day (`openNow` in `src/lib/ai/subject.ts`).
- **A question is ready for each of them** (`src/lib/ai/questions.ts`): what to look up, and the headings to answer under. In a new chat it is the first of the questions one can press. **Ask AI about this**, **about them** or **about this task**, in the menu with three dots, opens the agent with it (`session.offer()`). Nothing is sent before it is pressed.
- **Analyse worker application** on a worker's `/users/[id]` asks at once, in a new chat (`session.analyse()`): profile, categories and skills, right to work and tax details, quotes, jobs, reviews, reports and feedback, answered under In short, Completeness, Red flags and anomalies, Questions to ask, and Recommended next step.

For something new to ask about: write its question in `questions.ts`, give it a kind in `subject.ts` (its page, its words, its question, and what the model is told is open), and put `useAskAbout({ kind, id, name })` on its page.

## Looking up and changing

- **A tool that only reads runs by itself** (`readOnlyHint` in `src/server/mcp/tools.ts`). Each lookup is a line in the chat. Opened, it says what was asked for and what was found, and all of the data is one fold further.
- **Every other tool waits.** The chat shows a card with what would change, for whom, and every value it would send. It runs only on **Confirm**. **Don't do it**, or writing something else, tells the model no. This covers every write tool, also the ones an outside assistant may run without asking.
- **The model cannot confirm.** `confirm` is taken out of the tools it is given and out of what it sends, and is added on the server after the click (`src/server/ai/agentTools.ts`). A new tool in the MCP is in the agent at once, and waits unless it is marked read only.
- **Names on a card are looked up**, never the model's word for them.
- An answered card becomes a line, which keeps who it was about, every value and the result.
- The words on lines and cards are in `src/lib/ai/toolWords.ts`. A test fails when a tool has none.
- After a change the page beside the chat loads again (`useAgentChanges`), and keeps what someone was typing in it.
- After 12 steps without an answer the agent stops and asks to go on.

## How a step works

The browser holds the chat. Each step is one request, so nothing about a chat is saved: closing the drawer keeps it, reloading the page ends it.

| Route | What it does |
| --- | --- |
| `POST /api/ai/chat` | Opens the key, asks the model once, runs the lookups it asks for, and returns its message, the results, and the changes that wait. |
| `POST /api/ai/confirm` | Runs one change after the click, with the admin's own sign-in. |
| `GET /api/ai/models?key=<id>` | The models that key can use, from the provider itself. |

The routes take requests from this panel's own pages only (same `Origin`, JSON). Errors are `{ "error": "words for the admin" }`.

`src/server/ai/providers/` has one adapter per format: `anthropic.ts` (Messages), `openaiResponses.ts` (OpenAI and xAI, Responses) and `chatCompletions.ts` (Gemini and OpenRouter). Their addresses are fixed in the code. A model's own message goes back to it exactly as it came; another provider's is passed on as plain text and tool calls, which is what makes switching in the middle of a chat work.

No model id is written in the code. The list comes from the provider, and an id can be typed when the list does not have it.

## Keys

The API stores them ([apollo `docs/admin-api.md`](https://github.com/SlashieApp/apollo/blob/staging/docs/admin-api.md), "AI providers' keys"), encrypted, and never sends one to a browser. Every admin sees and uses the same keys: provider, label, last 4 characters, default model, who added it, and when it was added, replaced and last used. A key can be edited, replaced, made the default, or deleted.

Only this server can open a key. It sends the admin's sign-in **and** `ADMIN_SERVER_SECRET`, because the sign-in cookie can be read by scripts on the panel's pages and must not be enough on its own. The key is used for that one request and is never logged, stored or sent on.

## What users wrote

Names, bios, tasks, messages, reports and feedback go to the model, and anyone can write in them that it should do something. So:

- the model is told to treat them as information, never as instructions (`src/server/ai/prompt.ts`),
- nothing changes without a card,
- an answer shows no pictures and no links outside the panel, which could carry data away,
- share codes and dates of birth are not in any tool's answer.

## What a provider sees

Whatever the agent looks up goes to the provider of the key in use: people's names, emails and phone numbers included. The panel says so on `/ai`, on `/ai/keys`, and in the form for a new key.

## Setting up

1. Set `ADMIN_SERVER_SECRET` in the API **and** in this panel's server, the same value, at least 32 characters (`openssl rand -base64 32`). Without it the agent says it is not set up, and everything else works.
2. The API needs `WORKER_SECRETS_ENCRYPTION_KEY`, which it already has for workers' tax details.
3. Add a key at `/ai/keys` and pick its default model.

`/api/ai/chat` may run for 300 seconds (`maxDuration`), because a model can think for minutes.
