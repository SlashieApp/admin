import { describe, expect, it } from 'vitest'

import { inboxDrafts } from './inboxDrafts'

describe('what was typed and not sent yet', () => {
  it('is kept for each item, until it is dropped or someone logs out', () => {
    inboxDrafts.keep('feedback:f1', { text: 'Thanks' })
    inboxDrafts.keep('checks:u1', { ends: '2028-01-01' })
    inboxDrafts.keep('announcement:', { title: 'Hello' })
    expect(inboxDrafts.of('feedback:f1')).toEqual({ text: 'Thanks' })
    expect(inboxDrafts.of('feedback:f2')).toBeNull()
    inboxDrafts.drop('announcement:')
    expect(inboxDrafts.of('announcement:')).toBeNull()
    expect(inboxDrafts.of('feedback:f1')).toEqual({ text: 'Thanks' })
    inboxDrafts.forget()
    expect(inboxDrafts.of('feedback:f1')).toBeNull()
    expect(inboxDrafts.of('checks:u1')).toBeNull()
  })
})
