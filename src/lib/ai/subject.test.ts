import { describe, expect, it } from 'vitest'

import { chatContext, openAddress } from './context'
import {
  openNow,
  readyQuestion,
  subjectPath,
  subjectWords,
  type AgentSubject,
} from './subject'

const PERSON: AgentSubject = { kind: 'person', id: 'u1', name: 'Wren Example' }
const WORKER: AgentSubject = { kind: 'worker', id: 'u2', name: 'Mika Example' }
const CHECK: AgentSubject = { kind: 'check', id: 'u2', name: 'Mika Example' }
const TASK: AgentSubject = { kind: 'task', id: 't1', name: 'Hang an example door' }
const REPORT: AgentSubject = {
  kind: 'report',
  id: 'r1',
  name: 'Wren Example',
  targetType: 'USER',
  targetId: 'u1',
}
const FEEDBACK: AgentSubject = {
  kind: 'feedback',
  id: 'f1',
  name: 'Wren Example',
  category: 'BUG',
}
const ALL = [PERSON, WORKER, CHECK, TASK, REPORT, FEEDBACK]

const now = new Date('2026-12-22T23:30:00Z')
const TODAY = 'Today is Tuesday 22 December 2026.'

/** What goes along with a question on this page. */
function sent(
  pathname: string,
  about: AgentSubject | null = null,
  dropped: string | null = null,
) {
  return chatContext(openNow({ about, dropped }, pathname), now)
}

describe('what the admin sees that goes along', () => {
  it.each([
    [PERSON, 'Wren Example'],
    [WORKER, 'Mika Example'],
    [CHECK, 'Mika Example'],
    [TASK, 'this task: Hang an example door'],
    [REPORT, 'this report: Wren Example'],
    [FEEDBACK, 'this feedback: Wren Example'],
  ])('is said in words: $kind', (subject, words) => {
    expect(subjectWords(subject)).toBe(words)
  })
})

describe('what the model is told is open', () => {
  it('is the page, with the day in the UK', () => {
    expect(sent('/users')).toBe(`${TODAY} The admin has /users open in the panel.`)
    expect(sent('/ai/keys')).toContain('/ai/keys')
  })

  it('is nothing on Ask AI’s own page', () => {
    expect(sent('/ai')).toBe(TODAY)
  })

  it.each([
    [PERSON, '/users/u1'],
    [TASK, '/tasks/t1'],
    [CHECK, 'the right to work check of the user with id u2'],
    [REPORT, 'the report with id r1 (targetType USER, targetId u1)'],
    [FEEDBACK, 'the feedback message with id f1 (category BUG)'],
  ])('is the thing itself, by its id: $kind', (subject, words) => {
    expect(sent('/inbox', subject)).toBe(`${TODAY} The admin has ${words} open in the panel.`)
  })

  it('never has a name in it', () => {
    for (const subject of ALL) {
      expect(sent('/inbox', subject)).not.toMatch(/Wren|Mika|door/)
      expect(readyQuestion(subject).text).not.toMatch(/Wren|Mika|door/)
    }
  })

  it('is only the day once the admin took it away', () => {
    for (const subject of ALL) {
      expect(sent('/inbox', subject, subjectPath(subject))).toBe(TODAY)
    }
    // Another one is another matter.
    expect(sent('/inbox', TASK, subjectPath(REPORT))).toContain('/tasks/t1')
  })

  it('keeps a person away on their page too, also before it has loaded', () => {
    const dropped = subjectPath(CHECK)
    expect(sent('/users/u2', WORKER, dropped)).toBe(TODAY)
    expect(sent('/users/u2', null, dropped)).toBe(TODAY)
    expect(sent('/users/u1', null, dropped)).toContain('/users/u1')
  })
})

describe('the question that is ready', () => {
  it.each([
    [PERSON, 'Look into Wren Example'],
    [WORKER, 'Analyse Mika Example’s worker application'],
    [CHECK, 'Analyse Mika Example’s worker application'],
    [TASK, 'Look into Hang an example door'],
    [REPORT, 'Look into the report about Wren Example'],
    [FEEDBACK, 'Look into the feedback from Wren Example'],
  ])('fits what is open: $kind', (subject, label) => {
    const question = readyQuestion(subject)
    expect(question.label).toBe(label)
    expect(question.text).toContain(`id ${subject.id}`)
  })
})

describe('openAddress: which page is open', () => {
  it('says which page of the wiki, and leaves out what was looked for elsewhere', () => {
    expect(openAddress({ pathname: '/wiki', search: '?path=Home.md' })).toBe(
      '/wiki?path=Home.md',
    )
    expect(openAddress({ pathname: '/users', search: '?q=wren' })).toBe('/users')
  })
})
