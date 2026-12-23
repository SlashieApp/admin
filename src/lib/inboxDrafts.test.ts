import { describe, expect, it } from 'vitest'

import { inboxDrafts } from './inboxDrafts'

describe('what was typed for an item of the Inbox', () => {
  it('is kept for each item, until someone logs out', () => {
    inboxDrafts.keep('feedback:f1', { text: 'Thanks' })
    inboxDrafts.keep('checks:u1', { ends: '2028-01-01' })
    expect(inboxDrafts.of('feedback:f1')).toEqual({ text: 'Thanks' })
    expect(inboxDrafts.of('feedback:f2')).toBeNull()
    inboxDrafts.forget()
    expect(inboxDrafts.of('feedback:f1')).toBeNull()
    expect(inboxDrafts.of('checks:u1')).toBeNull()
  })
})
