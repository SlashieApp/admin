/**
 * What was typed and not sent yet: a reply or the dates of a check in the Inbox,
 * or an announcement. Going to another item or to a person and back does not lose
 * it. In this tab's memory only, as it is about people.
 */
const drafts = new Map<string, object>()

export const inboxDrafts = {
  of: <T extends object>(key: string): T | null =>
    (drafts.get(key) as T | undefined) ?? null,
  keep(key: string, draft: object) {
    drafts.set(key, draft)
  },
  drop(key: string) {
    drafts.delete(key)
  },
  forget() {
    drafts.clear()
  },
}
