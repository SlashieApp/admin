import { describe, expect, it } from 'vitest'

import { ADMIN_MCP_TOOLS } from '@/server/mcp/tools'

import { chatContext } from './context'
import { analyseWorkerApplication } from './questions'

describe('chatContext', () => {
  const now = new Date('2026-12-22T23:30:00Z')

  it('tells the model the day in the UK and the page the admin has open', () => {
    expect(chatContext('/users/u1', now)).toBe(
      'Today is Tuesday 22 December 2026. The admin has /users/u1 open in the panel.',
    )
  })

  it('leaves the agent’s own page out', () => {
    expect(chatContext('/ai', now)).toBe('Today is Tuesday 22 December 2026.')
    expect(chatContext('/ai/keys', now)).toBe('Today is Tuesday 22 December 2026.')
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
    const named = question.text.match(/\b[a-z]+(?:_[a-z]+)+\b/g) ?? []
    const lookups = ADMIN_MCP_TOOLS.filter((tool) => tool.annotations.readOnlyHint)
    expect(named.length).toBeGreaterThan(3)
    for (const name of named) {
      expect(lookups.map((tool) => tool.name)).toContain(name)
    }
  })

  it('covers profile, checks, history, reports and feedback', () => {
    for (const tool of ['get_user', 'get_worker_history', 'list_reports', 'list_feedback']) {
      expect(question.text).toContain(tool)
    }
  })
})
