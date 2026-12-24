import { describe, expect, it } from 'vitest'

import {
  parseTaskDossierTab,
  peopleOnTask,
  taskDossierPath,
} from './taskDossier'

describe('parseTaskDossierTab', () => {
  it('defaults to overview', () => {
    expect(parseTaskDossierTab(null)).toBe('overview')
    expect(parseTaskDossierTab('nope')).toBe('overview')
  })

  it('accepts dossier sections', () => {
    expect(parseTaskDossierTab('quotes')).toBe('quotes')
    expect(parseTaskDossierTab('activity')).toBe('activity')
    expect(parseTaskDossierTab('admin')).toBe('admin')
  })
})

describe('taskDossierPath', () => {
  it('omits the default overview tab from the URL', () => {
    expect(taskDossierPath('abc')).toBe('/tasks/abc')
    expect(taskDossierPath('abc', 'overview')).toBe('/tasks/abc')
    expect(taskDossierPath('abc', 'admin')).toBe('/tasks/abc?tab=admin')
  })
})

describe('peopleOnTask', () => {
  it('names everyone by their user id, and says whose account is disabled', () => {
    const people = peopleOnTask({
      poster: { id: 'u1', profile: { name: 'Jordan' }, disabled: true },
      workers: [
        { id: 'w2', userId: 'u2', legalName: 'Robin Legal' },
        { id: 'w4', userId: 'u4', user: { id: 'u4', email: 'four@example.test' } },
      ],
      quotes: [
        { worker: { id: 'u2', email: 'two@example.test' }, workerSuspended: true },
        { worker: { id: 'u3', profile: { name: 'Sam' } }, workerSuspended: false },
        // Their account is gone.
        { worker: null, workerSuspended: false },
      ],
    })
    expect(Object.fromEntries(people)).toEqual({
      u1: { name: 'Jordan', isDisabled: true },
      u2: { name: 'Robin Legal', isDisabled: true },
      u3: { name: 'Sam', isDisabled: false },
      u4: { name: 'four@example.test', isDisabled: false },
    })
  })

  it('does without the person who posted it', () => {
    expect(peopleOnTask({ poster: null, workers: [], quotes: [] }).size).toBe(0)
  })
})
