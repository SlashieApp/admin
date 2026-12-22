import { describe, expect, it } from 'vitest'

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

  it('has no em dash, so the model does not copy one', () => {
    expect(AGENT_PROMPT).not.toContain('—')
  })
})
