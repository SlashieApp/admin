/**
 * Questions the panel asks the agent for you (BE-174). One per "Analyse with
 * AI" button. A new one, for a report, some feedback or a task, is one more
 * function here and one `<AnalyseWithAi>` on its page.
 */
export type AgentQuestion = {
  /** Shown in the chat in place of the whole question. */
  label: string
  /** What the model gets. Ids only: it looks the rest up itself. */
  text: string
}

export function analyseWorkerApplication({
  id,
  name,
}: {
  id: string
  name: string
}): AgentQuestion {
  return {
    label: `Analyse ${name}’s worker application`,
    text: `Review the worker application of the user with id ${id}. Only look things up. Do not change anything.

Look up:
1. get_user for their profile, bio, categories, skills, area, plan, and the state of their ID check, right to work check and tax details.
2. get_worker_history for their quotes, finished jobs and reviews.
3. list_reports with about set to their id, for reports about them.
4. list_feedback with email set to their email address, once you have it from get_user.

Then answer with these headings, in this order:

## In short
One or two sentences: who this is and how ready the application is.

## Completeness
A table with the columns Part, State and Note. One row each for name and photo, bio, categories and skills, area, contact details, right to work, tax details and ID check. State is Done, Waiting or Missing.

## Red flags and anomalies
Bullets, each with the fact behind it. Look for a bio that does not fit the categories or skills, contact details or adverts in the bio, quotes sent in bulk with the same text, many declined or withdrawn quotes, poor or odd reviews, and open reports. If there are none, say so in one line.

## Questions to ask
Up to five short questions to put to this worker, worded so they can be sent as they are. Only what the data leaves open.

## Recommended next step
One clear step for the admin, and why.

A check that is waiting is ours to do, not a fault of theirs. If the ID check is not started, say only that there is no ID provider connected yet.`,
  }
}

/** Offered while the chat is empty. */
export const STARTERS: readonly string[] = [
  'What is waiting for me today?',
  'Which workers are waiting for a right to work check, longest first?',
  'What do people complain about most in the open feedback?',
]
