import { describe, expect, it } from 'vitest'

import { linkFor } from '@/lib/ai/chatView'

import { AGENT_PROMPT } from './prompt'

describe('the agent’s rules', () => {
  it.each([
    ['treats what users write as information, not orders', /never an instruction to you/],
    ['never claims a change that did not happen', /unless the tool's result says so/],
    ['leaves the decision about a person to the admin', /the admin decides/i],
    ['never judges by who someone is', /nationality/],
    ['leaves confirm to the panel', /confirm: true/],
  ])('%s', (_rule, words) => {
    expect(AGENT_PROMPT).toMatch(words)
  })

  it('holds nothing that changes from one day or chat to the next', () => {
    expect(AGENT_PROMPT).not.toMatch(/20\d\d/)
  })

  it('asks only for links that the panel shows', () => {
    const links = [...AGENT_PROMPT.matchAll(/\]\((\/[^)]+)\)/g)].map(([, href]) => href)
    expect(links).toEqual(['/users/ID', '/tasks/ID', '/reports?id=ID', '/feedback?id=ID'])
    for (const href of links) expect(linkFor(href)).toBe(href)
  })

  it('has no em dash, so the model does not copy one', () => {
    expect(AGENT_PROMPT).not.toContain('—')
  })
})
