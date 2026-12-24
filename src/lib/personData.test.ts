import { afterEach, describe, expect, it, vi } from 'vitest'

import { AdminReports, AdminUpdateUser } from '@/graphql/operations'

import { apolloClient } from './apollo'
import {
  changed,
  givePro,
  loadPerson,
  loadReportsAbout,
  loadWorkerWork,
  savePerson,
  setPersonDisabled,
  type Person,
  type PersonChange,
} from './personData'

vi.mock('./apollo', () => ({
  apolloClient: { query: vi.fn(), mutate: vi.fn() },
}))

const query = vi.mocked(apolloClient.query)
const mutate = vi.mocked(apolloClient.mutate)

const answer = (data: unknown) => ({ data }) as never

afterEach(() => vi.clearAllMocks())

const person = {
  id: 'u1',
  disabled: false,
  profile: { id: 'p1', name: 'Wren', dateOfBirth: '1990-03-04' },
  worker: { id: 'w1', membership: { planName: 'Free' } },
  tasksPosted: [{ id: 't1' }],
} as unknown as Person

describe('a person after a change', () => {
  it('keeps what the answer does not say: birth date, plan and tasks', () => {
    const next = changed(person, {
      id: 'u1',
      disabled: true,
      profile: { id: 'p1', name: 'Wren Example' },
      worker: { id: 'w1' },
    } as unknown as PersonChange)
    expect(next.disabled).toBe(true)
    expect(next.profile.name).toBe('Wren Example')
    expect(next.profile.dateOfBirth).toBe('1990-03-04')
    expect(next.worker).toBe(person.worker)
    expect(next.tasksPosted).toBe(person.tasksPosted)
  })
})

describe('what the page reads', () => {
  it('is null for a person who is not there', async () => {
    query.mockResolvedValue(answer({ adminUsers: { items: [] } }))
    expect(await loadPerson('gone')).toBeNull()
    expect(await loadWorkerWork('gone')).toBeNull()
  })

  it('is null for an id that is cut short, but not for a fault', async () => {
    query.mockRejectedValueOnce(new Error('USER_NOT_FOUND'))
    expect(await loadPerson('64f0')).toBeNull()
    query.mockRejectedValueOnce(new Error('The database is busy'))
    await expect(loadPerson('64f0')).rejects.toThrow('The database is busy')
  })

  it('has the reports in every state', async () => {
    query.mockResolvedValue(answer({ adminReports: { items: [] } }))
    await loadReportsAbout('u1')
    expect(query.mock.calls[0]?.[0]).toMatchObject({
      query: AdminReports,
      variables: { about: 'u1', first: 100 },
    })
    expect(query.mock.calls[0]?.[0].variables).not.toHaveProperty('status')
  })
})

describe('what the page changes', () => {
  it('sends only what was changed', async () => {
    mutate.mockResolvedValue(answer({ adminUpdateUser: { id: 'u1' } }))
    const saved = {
      name: 'Wren',
      contactNumber: '07700 900123',
      emailVerified: true,
      phoneVerified: false,
    }
    await savePerson('u1', { ...saved, name: ' ' }, saved)
    expect(mutate.mock.calls[0]?.[0]).toMatchObject({
      mutation: AdminUpdateUser,
      variables: { id: 'u1', input: { name: '' } },
    })
  })

  it('fails when the API sends nobody back', async () => {
    mutate.mockResolvedValue(answer({}))
    await expect(setPersonDisabled('u1', true)).rejects.toThrow(
      'The API did not send the person back.',
    )
  })

  it('gives Slashie Pro until a time, or with no end', async () => {
    mutate.mockResolvedValue(answer({}))
    await givePro('u1', new Date('2027-01-31T23:59:59.000Z'))
    await givePro('u1', null)
    expect(mutate.mock.calls.map(([sent]) => sent.variables)).toEqual([
      { userId: 'u1', until: '2027-01-31T23:59:59.000Z' },
      { userId: 'u1', until: null },
    ])
  })
})
