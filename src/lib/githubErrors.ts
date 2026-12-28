import { graphqlErrorMessage } from '@/lib/graphqlErrors'

/**
 * Why the API could not read GitHub, or could not write the weekly analysis, in
 * words. The codes are the API's.
 */
const WORDS: Record<string, string> = {
  GITHUB_NOT_CONFIGURED:
    'The API has no GitHub token yet. A developer needs to add GITHUB_REPO_ACCESS and GITHUB_ISSUE_ACCESS to it.',
  GITHUB_ACCESS_REFUSED:
    'GitHub turned the API away. Its token has run out, or may not read this repository.',
  GITHUB_UNAVAILABLE: 'GitHub did not answer. Try again in a minute.',
  WIKI_FILE_NOT_FOUND: 'There is no such page. It may have moved.',
  WIKI_SEARCH_TOO_SHORT: 'Type two letters or more.',
  ANTHROPIC_NOT_CONFIGURED:
    'The API has no Anthropic key yet. A developer needs to add ANTHROPIC_API_KEY to it.',
  ANALYSIS_NOTHING_TO_READ:
    'There are no progress pages in the wiki to write it from.',
  ANALYSIS_FAILED: 'The AI gave no answer that could be used.',
  AI_KEY_NOT_ALLOWED: 'An AI key may not do this. Sign in as yourself.',
}

/** A code of the API in words. Anything else as it came. */
export function codeWords(code: string): string {
  return WORDS[code] ?? code
}

export function githubErrorWords(error: unknown): string {
  return codeWords(graphqlErrorMessage(error))
}
