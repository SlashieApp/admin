import { describe, expect, it } from 'vitest'

import {
  buildAdminUpdateUserInput,
  isWorkerUser,
  userEditProblem,
  userToFormValues,
  withContactNumber,
} from './userInput'

const saved = userToFormValues({
  emailVerified: true,
  phoneVerified: true,
  profile: { name: ' Alex Poster ', contactNumber: '+447700900123' },
})

describe('what the edit form starts with', () => {
  it('has what is saved, and empty fields for what is not there', () => {
    expect(saved).toEqual({
      name: 'Alex Poster',
      contactNumber: '+447700900123',
      emailVerified: true,
      phoneVerified: true,
    })
    expect(userToFormValues({ profile: null })).toEqual({
      name: '',
      contactNumber: '',
      emailVerified: false,
      phoneVerified: false,
    })
  })
})

describe('what the edit form sends', () => {
  const send = (change: Partial<typeof saved>) =>
    buildAdminUpdateUserInput({ ...saved, ...change }, saved)

  it('is only what was changed', () => {
    expect(send({})).toEqual({})
    expect(send({ name: ' Alex Poster  ' })).toEqual({})
    expect(send({ name: 'Alex Example ' })).toEqual({ name: 'Alex Example' })
    expect(send({ emailVerified: false })).toEqual({ emailVerified: false })
    expect(send({ phoneVerified: false })).toEqual({ phoneVerified: false })
  })

  it('sends an empty text, not null, for what was cleared', () => {
    expect(send({ name: '  ' })).toEqual({ name: '' })
    expect(send(withContactNumber(' ', saved))).toEqual({ contactNumber: '' })
  })

  it('leaves the tick of a new number to the API, unless someone sets it', () => {
    const changed = withContactNumber('07700 900456', saved)
    expect(changed.phoneVerified).toBe(false)
    expect(send(changed)).toEqual({ contactNumber: '07700 900456' })
    expect(send({ ...changed, phoneVerified: true })).toEqual({
      contactNumber: '07700 900456',
      phoneVerified: true,
    })
  })

  it('gives the tick back with the saved number', () => {
    expect(withContactNumber('+447700900123 ', saved).phoneVerified).toBe(true)
    const none = { ...saved, phoneVerified: false }
    expect(withContactNumber('+447700900123', none).phoneVerified).toBe(false)
  })
})

describe('why the edit form was not saved', () => {
  it('says what is wrong with the number at its field', () => {
    expect(userEditProblem('INVALID_PHONE_NUMBER').field).toBe('contactNumber')
    expect(userEditProblem('Phone number is already in use')).toEqual({
      field: 'contactNumber',
      text: 'Another account has this phone number.',
    })
  })

  it('says anything else as it is', () => {
    expect(userEditProblem('USER_NOT_FOUND')).toEqual({
      field: null,
      text: 'USER_NOT_FOUND',
    })
  })
})

describe('isWorkerUser', () => {
  it('is true only when a linked worker profile id exists', () => {
    expect(isWorkerUser({ worker: { id: 'w1' } })).toBe(true)
    expect(isWorkerUser({ worker: null })).toBe(false)
    expect(isWorkerUser({})).toBe(false)
  })
})
