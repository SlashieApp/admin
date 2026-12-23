import { describe, expect, it } from 'vitest'

import {
  hasFormatting,
  taskDescriptionText,
  taskDescriptionToStore,
} from './taskDescription'

describe('taskDescriptionText', () => {
  it('leaves plain text as it was typed', () => {
    expect(taskDescriptionText('Mow the lawn.\n\nBring a mower.')).toBe(
      'Mow the lawn.\n\nBring a mower.',
    )
    expect(taskDescriptionText('2 < 3, and <3 too')).toBe('2 < 3, and <3 too')
    expect(taskDescriptionText(null)).toBe('')
  })

  it('gives each paragraph its line', () => {
    expect(taskDescriptionText('<p>One</p><p><br></p><p>Two</p>')).toBe(
      'One\n\nTwo',
    )
    // The way a browser writes a second line under an unwrapped first one.
    expect(taskDescriptionText('One<div>Two</div><div>Three<br></div>')).toBe(
      'One\nTwo\nThree',
    )
  })

  it('shows list points as points and numbers as numbers', () => {
    expect(
      taskDescriptionText(
        'Bring:<ul><li>A <b>ladder</b></li><li>Paint</li></ul>Then:<ol><li>Sand</li><li>Paint</li></ol>',
      ),
    ).toBe('Bring:\n• A ladder\n• Paint\nThen:\n1. Sand\n2. Paint')
  })

  it('drops the tags around a word and reads the characters back once', () => {
    expect(
      taskDescriptionText('<p><strong>Tom</strong> &amp;&nbsp;<em>Jerry</em></p>'),
    ).toBe('Tom & Jerry')
    expect(taskDescriptionText('&amp;lt;b&amp;gt;')).toBe('&lt;b&gt;')
    expect(taskDescriptionText('<p style="color:red">Red</p>')).toBe('Red')
  })
})

describe('hasFormatting', () => {
  it('is about bold, italic and lists, not about paragraphs', () => {
    expect(hasFormatting('<p>One <b>two</b></p>')).toBe(true)
    expect(hasFormatting('<ul><li>One</li></ul>')).toBe(true)
    expect(hasFormatting('<p>One</p><p>Two<br></p>')).toBe(false)
    expect(hasFormatting('Plain')).toBe(false)
    expect(hasFormatting(null)).toBe(false)
  })
})

describe('taskDescriptionToStore', () => {
  it('comes back as the same words', () => {
    for (const words of ['Tom & Jerry', 'a <b>bold</b> claim', '1 < 2 > 0', 'One\n\nTwo', '&lt;']) {
      const stored = taskDescriptionToStore(words)
      expect(hasFormatting(stored)).toBe(false)
      expect(taskDescriptionText(stored)).toBe(words)
    }
  })

  it('is empty for an empty field', () => {
    expect(taskDescriptionToStore('  \n ')).toBe('')
  })
})
