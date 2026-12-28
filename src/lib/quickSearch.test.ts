import { TaskStatus } from '@codegen/schema'
import { describe, expect, it } from 'vitest'

import {
  nextRow,
  pageHits,
  personHit,
  taskHit,
  withOpened,
  type Hit,
} from './quickSearch'

const PERSON = {
  id: 'u1',
  email: 'one@example.com',
  disabled: false,
  profile: { name: 'Person One' },
  worker: null,
}

const TASK = {
  id: 't1',
  title: 'A task',
  status: TaskStatus.Open,
  categories: ['Cleaning'],
  suspension: null,
  poster: { id: 'u1', profile: { name: 'Person One' } },
}

describe('a person in the search', () => {
  it('has their name, their email and what stands out', () => {
    expect(personHit(PERSON)).toEqual({
      kind: 'person',
      id: 'u1',
      href: '/users/u1',
      title: 'Person One',
      detail: 'one@example.com',
      mark: undefined,
    })
    expect(personHit({ ...PERSON, worker: { id: 'w1' } }).mark).toBe('Worker')
    expect(
      personHit({ ...PERSON, worker: { id: 'w1' }, disabled: true }).mark,
    ).toBe('Disabled')
  })

  it('does not say the email twice', () => {
    const hit = personHit({ ...PERSON, profile: null })
    expect(hit.title).toBe('one@example.com')
    expect(hit.detail).toBeUndefined()
  })
})

describe('a task in the search', () => {
  it('has its title, its category, who posted it and its status', () => {
    expect(taskHit(TASK)).toEqual({
      kind: 'task',
      id: 't1',
      href: '/tasks/t1',
      title: 'A task',
      detail: 'Cleaning · Person One',
      mark: 'Open',
    })
  })

  it('says it is suspended before it says its status', () => {
    const suspension = { bySlashie: false, posterSuspended: true }
    expect(taskHit({ ...TASK, suspension }).mark).toBe('Suspended')
  })

  it('leaves out what is not known', () => {
    expect(taskHit({ ...TASK, poster: null }).detail).toBe('Cleaning')
    expect(
      taskHit({ ...TASK, categories: [], poster: null }).detail,
    ).toBeUndefined()
  })
})

describe('pages in the search', () => {
  it('are all there before anything is typed', () => {
    expect(pageHits('').map((hit) => hit.title)).toEqual([
      'Home',
      'Inbox',
      'Tasks',
      'People',
      'Announcements',
      'Reports',
      'Wiki',
      'Issues',
      'AI keys',
      'Ask AI',
      'Provider keys',
    ])
  })

  it('are found by any part of their name', () => {
    expect(pageHits(' KEYS ').map((hit) => hit.href)).toEqual([
      '/ai-keys',
      '/ai/keys',
    ])
    expect(pageHits('zzz')).toEqual([])
  })
})

describe('what was opened last', () => {
  const hit = (n: number): Hit => ({ kind: 'task', href: `/tasks/${n}`, title: `${n}` })

  it('comes first, and is there once', () => {
    const list = [1, 2, 3].reduce<Hit[]>((all, n) => withOpened(all, hit(n)), [])
    expect(list.map((one) => one.title)).toEqual(['3', '2', '1'])
    expect(withOpened(list, hit(1)).map((one) => one.title)).toEqual(['1', '3', '2'])
  })

  it('is kept for the last five', () => {
    const list = [1, 2, 3, 4, 5, 6].reduce<Hit[]>(
      (all, n) => withOpened(all, hit(n)),
      [],
    )
    expect(list.map((one) => one.title)).toEqual(['6', '5', '4', '3', '2'])
  })
})

describe('the arrow keys', () => {
  it('go round at either end', () => {
    expect(nextRow(0, 3, 'ArrowDown')).toBe(1)
    expect(nextRow(2, 3, 'ArrowDown')).toBe(0)
    expect(nextRow(0, 3, 'ArrowUp')).toBe(2)
  })

  it('stay put with nothing to go to', () => {
    expect(nextRow(0, 0, 'ArrowDown')).toBe(0)
    expect(nextRow(1, 3, 'a')).toBe(1)
  })
})
