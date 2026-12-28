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

- **A tool that only reads runs by itself.** Each lookup is a line in the chat. Opened, it says what was asked for and what was found, and all of the data is one fold further.
- **Every other tool waits.** The chat shows a card with what would change, for whom, and every value it would send. It runs only on **Confirm**. **Don't do it**, or writing something else, tells the model no. This covers every write tool, also the ones an outside assistant may run without asking.
- **It reads the wiki and the marketing plan** too: which pages there are, a search through them, and one page.
- An answered card becomes a line, which keeps who it was about, every value and the result.
- The words on lines and cards are in `src/lib/ai/toolWords.ts`. Its test holds the list of the API's tools and fails when one has no words.
- After a change the page beside the chat loads again (`useAgentChanges`), and keeps what someone was typing in it.
- After 12 steps without an answer the agent stops and asks to go on.
- An answer shows no pictures and no links outside the panel, which could carry data away.

## How a step works

The browser holds the chat. Each step is one request, so nothing about a chat is saved: closing the drawer keeps it, reloading the page ends it.

The API does the work: it opens the provider's key, asks the model, runs the lookups and checks the click. `src/lib/ai/agentApi.ts` calls it from the browser, at `/ai/chat`, `/ai/confirm` and `/ai/models` of `NEXT_PUBLIC_GRAPHQL_URL`, with the admin's own sign-in. An answer that takes long starts with status 200 before it is known whether it works, so the body is read for `error` too, not only the status.

How that side works, the keys, and what the model is told about words that users wrote are in [apollo `docs/admin-ask-ai.md`](https://github.com/SlashieApp/apollo/blob/main/docs/admin-ask-ai.md). This panel holds no key and needs no setting for it.

## What a provider sees

Whatever the agent looks up goes to the provider of the key in use: people's names, emails and phone numbers included. The panel says so on `/ai`, on `/ai/keys`, and in the form for a new key.

## Setting up

Add a key at `/ai/keys` and pick its default model.
