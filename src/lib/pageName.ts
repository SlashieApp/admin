import { AGENT_PATH } from '@/lib/ai/context'
import { DAILY_NAV, isNavActive, isOpenItem, MORE_NAV } from '@/lib/nav'

/** What a page is called after "Back to". Null for one with no name of its own. */
export function pageName(pathname: string): string | null {
  if (/^\/tasks\/[^/]+$/.test(pathname)) return 'the task'
  if (/^\/users\/[^/]+$/.test(pathname)) return 'the person'
  if (isNavActive(AGENT_PATH, pathname)) return 'Ask AI'
  const item = [...DAILY_NAV, ...MORE_NAV].find((one) =>
    isOpenItem(one, pathname),
  )
  return item?.label ?? null
}
