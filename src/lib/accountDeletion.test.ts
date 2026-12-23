import { describe, expect, it } from 'vitest'

import { deletionNotice } from './accountDeletion'

describe('deletionNotice', () => {
  it('says when the account goes, and who can stop it', () => {
    const notice = deletionNotice('2027-01-12T09:30:00.000Z')
    expect(notice).toContain('On 12 Jan 2027 their name')
    expect(notice).toContain('Only they can stop it')
  })

  it('says nothing about an account nobody asked to delete', () => {
    expect(deletionNotice(null)).toBeNull()
    expect(deletionNotice(undefined)).toBeNull()
  })
})
