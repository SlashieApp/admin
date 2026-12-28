import { describe, expect, it } from 'vitest'

import { codeWords, githubErrorWords } from './githubErrors'

describe('why GitHub could not be read, in words', () => {
  it('says what a developer has to add', () => {
    expect(codeWords('GITHUB_NOT_CONFIGURED')).toContain('GITHUB_REPO_ACCESS')
    expect(codeWords('ANTHROPIC_NOT_CONFIGURED')).toContain('ANTHROPIC_API_KEY')
  })

  it('leaves what it does not know as it came', () => {
    expect(githubErrorWords(new Error('Failed to fetch'))).toBe('Failed to fetch')
    expect(githubErrorWords(new Error('GITHUB_UNAVAILABLE'))).toBe(
      'GitHub did not answer. Try again in a minute.',
    )
  })
})
