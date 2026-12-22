import { redirect } from 'next/navigation'

import { rootPath } from '@/lib/nav'

/** Admin opens on the dashboard. An old link to the task list still works. */
export default async function RootPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const query = await searchParams
  redirect(
    rootPath({
      get(name) {
        const value = query[name]
        return (Array.isArray(value) ? value[0] : value) ?? null
      },
    }),
  )
}
