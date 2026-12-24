import { describe, expect, it } from 'vitest'

import { deletionNotice } from './accountDeletion'

describe('deletionNotice', () => {
  it('says who asked, when the account goes, and who can stop it', () => {
    const notice = deletionNotice('Wren', '2027-01-12T09:30:00.000Z')
    expect(notice?.title).toBe('Wren asked for their account to be deleted')
    expect(notice?.text).toContain('On 12 Jan 2027 their name')
    expect(notice?.text).toContain('Only they can stop it')
  })

  it('says nothing about an account nobody asked to delete', () => {
    expect(deletionNotice('Wren', null)).toBeNull()
    expect(deletionNotice('Wren', undefined)).toBeNull()
  })
})
