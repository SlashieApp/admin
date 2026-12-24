import { describe, expect, it } from 'vitest'

import { ADMIN_MCP_TOOLS } from '@/server/mcp/tools'

import { chatContext } from './context'
import {
  analyseFeedback,
  analyseReport,
  analysePerson,
  analyseTask,
  analyseWorkerApplication,
  type AgentQuestion,
} from './questions'

/** The tools a question names. They have to exist, and change nothing. */
function expectLookUpsOnly(question: AgentQuestion, atLeast: number) {
  const named = question.text.match(/\b[a-z]+(?:_[a-z]+)+\b/g) ?? []
  const lookups = ADMIN_MCP_TOOLS.filter((tool) => tool.annotations.readOnlyHint)
  expect(new Set(named).size).toBeGreaterThanOrEqual(atLeast)
  for (const name of named) {
    expect(lookups.map((tool) => tool.name)).toContain(name)
  }
}

describe('chatContext', () => {
  const now = new Date('2026-12-22T23:30:00Z')

  it('tells the model the day in the UK and the page the admin has open', () => {
    expect(chatContext('/users/u1', now)).toBe(
      'Today is Tuesday 22 December 2026. The admin has /users/u1 open in the panel.',
    )
  })

  it('leaves the agent’s own page out', () => {
    expect(chatContext('/ai', now)).toBe('Today is Tuesday 22 December 2026.')
    // The chat can be open beside its keys.
    expect(chatContext('/ai/keys', now)).toContain('/ai/keys')
  })
})

describe('analyseWorkerApplication', () => {
  const question = analyseWorkerApplication({ id: 'u1', name: 'Wren Example' })

  it('shows a short label and works from the id, not the name', () => {
    expect(question.label).toBe('Analyse Wren Example’s worker application')
    expect(question.text).toContain('u1')
    expect(question.text).not.toContain('Wren')
  })

  it('asks for the four parts of the review', () => {
    for (const heading of [
      '## Completeness',
      '## Red flags and anomalies',
      '## Questions to ask',
      '## Recommended next step',
    ]) {
      expect(question.text).toContain(heading)
    }
  })

  it('names only tools that exist, and none that changes anything', () => {
    expectLookUpsOnly(question, 4)
  })

  it('covers profile, checks, history, reports and feedback', () => {
    for (const tool of ['get_user', 'get_worker_history', 'list_reports', 'list_feedback']) {
      expect(question.text).toContain(tool)
    }
  })
})

describe('analysePerson', () => {
  const question = analysePerson({ id: 'u1', name: 'Wren Example' })

  it('works from the id, and leaves the name out', () => {
    expect(question.label).toBe('Look into Wren Example')
    expect(question.text).toContain('u1')
    expect(question.text).not.toContain('Wren')
  })

  it('names only tools that exist, and none that changes anything', () => {
    expectLookUpsOnly(question, 4)
  })
})

describe('analyseTask', () => {
  const question = analyseTask({ id: 't1', title: 'Hang an example door' })

  it('works from the id, and leaves the title out', () => {
    expect(question.label).toBe('Look into Hang an example door')
    expect(question.text).toContain('t1')
    expect(question.text).not.toContain('door')
  })

  it('names only tools that exist, and none that changes anything', () => {
    expectLookUpsOnly(question, 4)
  })
})

describe('the questions about something in the Inbox', () => {
  const report = analyseReport({
    id: 'r1',
    targetType: 'WORKER',
    title: 'Wren Example',
  })
  const feedback = analyseFeedback({
    id: 'f1',
    category: 'BUG',
    name: 'Mika Example',
  })

  it('work from the id, and leave the name out', () => {
    expect(report.label).toBe('Look into the report about Wren Example')
    expect(report.text).toContain('r1')
    expect(report.text).toContain('WORKER')
    expect(report.text).not.toContain('Wren')
    expect(feedback.label).toBe('Look into the feedback from Mika Example')
    expect(feedback.text).toContain('f1')
    expect(feedback.text).toContain('BUG')
    expect(feedback.text).not.toContain('Mika')
  })

  it('name only tools that exist, and none that changes anything', () => {
    expectLookUpsOnly(report, 5)
    expectLookUpsOnly(feedback, 2)
  })
})
