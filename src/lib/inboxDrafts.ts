/**
 * What was typed for an item of the Inbox: a reply, the dates of a check. Going
 * to another item or to a person and back does not lose it. In this tab's memory
 * only, as it is about people.
 */
const drafts = new Map<string, object>()

export const inboxDrafts = {
  of: <T extends object>(key: string): T | null =>
    (drafts.get(key) as T | undefined) ?? null,
  keep(key: string, draft: object) {
    drafts.set(key, draft)
  },
  forget() {
    drafts.clear()
  },
}
