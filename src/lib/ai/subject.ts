import { itemPath } from '@/lib/inboxAddress'
import { personPath } from '@/lib/person'

import { AGENT_PATH } from './context'
import {
  analyseFeedback,
  analysePerson,
  analyseReport,
  analyseTask,
  analyseWorkerApplication,
  type AgentQuestion,
} from './questions'

/**
 * What the admin has open and can ask about. `name` is for their own eyes: the
 * model gets ids, and looks the rest up itself.
 */
export type AgentSubject = { id: string; name: string } & (
  // A right to work check has the id of the person it is about.
  | { kind: 'person' | 'worker' | 'check' | 'task' }
  | { kind: 'report'; targetType: string; targetId: string }
  | { kind: 'feedback'; category: string }
)

/**
 * Its own page. What the admin took away is remembered by this, so a person
 * stays away on their page and on their check in the Inbox.
 */
export function subjectPath(subject: AgentSubject): string {
  switch (subject.kind) {
    case 'task':
      return `/tasks/${subject.id}`
    case 'report':
      return itemPath('reports', subject.id)
    case 'feedback':
      return itemPath('feedback', subject.id)
    default:
      return personPath(subject.id)
  }
}

/** After "About": a person by name, the rest as what it is and its name. */
export function subjectWords({ kind, name }: AgentSubject): string {
  return kind === 'task' || kind === 'report' || kind === 'feedback'
    ? `this ${kind}: ${name}`
    : name
}

/** The question that is ready for it. */
export function readyQuestion(subject: AgentSubject): AgentQuestion {
  const { id, name } = subject
  switch (subject.kind) {
    case 'person':
      return analysePerson({ id, name })
    case 'worker':
    case 'check':
      return analyseWorkerApplication({ id, name })
    case 'task':
      return analyseTask({ id, title: name })
    case 'report':
      return analyseReport({ id, targetType: subject.targetType, title: name })
    case 'feedback':
      return analyseFeedback({ id, category: subject.category, name })
  }
}

/**
 * What the model is told is open. Null for nothing: on Ask AI's own page, and
 * when the admin took it away.
 */
export function openNow(
  { about, dropped }: { about: AgentSubject | null; dropped: string | null },
  pathname: string,
): string | null {
  if (about) return subjectPath(about) === dropped ? null : openWords(about)
  // The page of someone who was taken away has no name yet while it loads.
  return pathname === AGENT_PATH || pathname === dropped ? null : pathname
}

function openWords(subject: AgentSubject): string {
  switch (subject.kind) {
    case 'report':
      return `the report with id ${subject.id} (targetType ${subject.targetType}, targetId ${subject.targetId})`
    case 'feedback':
      return `the feedback message with id ${subject.id} (category ${subject.category})`
    case 'check':
      return `the right to work check of the user with id ${subject.id}`
    default:
      return subjectPath(subject)
  }
}
