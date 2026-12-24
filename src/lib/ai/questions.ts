/**
 * Questions the panel asks the agent for you (BE-174), each from the menu of
 * what it is about. A new one is one more function here and one more line in
 * that menu.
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

/** The same for someone who is no worker. */
export function analysePerson({
  id,
  name,
}: {
  id: string
  name: string
}): AgentQuestion {
  return {
    label: `Look into ${name}`,
    text: `Look into the user with id ${id}. Only look things up. Do not change anything.

Look up:
1. get_user for their account and the tasks they posted.
2. get_task for the newest of those tasks, three at most.
3. list_reports with about set to their id, for reports about them.
4. list_feedback with email set to their email address, once you have it from get_user.

Then answer with these headings, in this order:

## In short
One or two sentences: who this is and what they use Slashie for.

## Their tasks
How many there are, in which state, and whether they get quotes and bookings.

## Anything odd
Bullets, each with the fact behind it. Look for the same task posted many times, contact details or adverts in a task, bookings that are often cancelled, and open reports. If there is nothing, say so in one line.

## Recommended next step
One clear step for the admin, and why. "Nothing to do" is a good answer.`,
  }
}

export function analyseTask({
  id,
  title,
}: {
  id: string
  title: string
}): AgentQuestion {
  return {
    label: `Look into ${title}`,
    text: `Look into the task with id ${id}. Only look things up. Do not change anything.

Look up:
1. get_task for what was asked, its quotes and bookings, and what happened on it.
2. get_user for the person who posted it.
3. list_reports with about set to that person's id, for reports about them and their tasks.
4. get_worker_history with the user id of the worker who is booked, when there is one.

Then answer with these headings, in this order:

## In short
One or two sentences: what is asked, and how far it is.

## Quotes and bookings
How many quotes it has and how they compare with the budget, who is booked, and whether anything waits for one of the two.

## Anything odd
Bullets, each with the fact behind it. Look for contact details or adverts in the text, a budget that does not fit the job, quotes with the same text, a booking that was cancelled or moved often, and open reports. If there is nothing, say so in one line.

## Recommended next step
One clear step for the admin, and why. "Nothing to do" is a good answer.`,
  }
}

export function analyseReport({
  id,
  targetType,
  title,
}: {
  id: string
  targetType: string
  title: string
}): AgentQuestion {
  return {
    label: `Look into the report about ${title}`,
    text: `Look into the report with id ${id}. Only look things up. Do not change anything.

Look up:
1. list_reports with targetType set to ${targetType}, and find the one with that id. Go on to the next page if it is not on the first.
2. What was reported, by the report's targetId: get_user for a USER, list_users with search set to the id for a WORKER, get_task for a TASK. A REVIEW and a MESSAGE have no look-up, so go by what the report itself says.
3. list_reports with about set to the user id of the person behind it, for other reports about them.
4. get_worker_history with that user id, when they are a worker.

Then answer with these headings, in this order:

## In short
One or two sentences: what was reported, and how serious it looks.

## What speaks for it, and what against it
Bullets, each with the fact behind it. Say what you could not look up.

## Other reports
How many others there are about the same person, and whether they say the same.

## Recommended next step
One clear step for the admin, and why.`,
  }
}

export function analyseFeedback({
  id,
  category,
  name,
}: {
  id: string
  category: string
  name: string
}): AgentQuestion {
  return {
    label: `Look into the feedback from ${name}`,
    text: `Look into the feedback message with id ${id}. Only look things up. Do not change anything.

Look up:
1. list_feedback with category set to ${category}, and find the one with that id. Go on to the next page if it is not on the first.
2. The other messages in that list that are about the same thing.
3. get_user with its userId, when it has one.

Then answer with these headings, in this order:

## In short
One or two sentences: what they want, and how much it matters.

## Who else says so
How many others wrote about the same thing, and when. If nobody did, say so in one line.

## A reply
A short, friendly reply in plain words, ready to copy. Promise nothing that is not known.

## Recommended next step
One clear step for the admin, and why.`,
  }
}

/** Offered while the chat is empty. */
export const STARTERS: readonly string[] = [
  'What is waiting for me today?',
  'Which workers are waiting for a right to work check, longest first?',
  'What do people complain about most in the open feedback?',
]
