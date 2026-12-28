'use client'

import type { AdminWikiTreeQuery } from '@codegen/schema'
import { ChevronLeft } from 'lucide-react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useMemo } from 'react'

import { FilterToolbar } from '@/components/FilterToolbar'
import { Header } from '@/components/Header'
import { LoadError } from '@/components/LoadError'
import { Segmented } from '@/components/Segmented'
import { WikiFile } from '@/components/WikiFile'
import { WikiFound, WikiTree } from '@/components/WikiTree'
import { AdminWikiTree } from '@/graphql/operations'
import { apolloClient } from '@/lib/apollo'
import { showFilters } from '@/lib/filterForm'
import { codeWords } from '@/lib/githubErrors'
import { useOpenRow } from '@/lib/useOpenRow'
import {
  findPage,
  parseWikiView,
  startPage,
  wikiPath,
  type WikiRepo,
} from '@/lib/wiki'

const REPOS: { value: WikiRepo; label: string }[] = [
  { value: 'WIKI', label: 'Wiki' },
  { value: 'MARKETING', label: 'Marketing' },
]

/** One letter finds almost every page. The API asks for two as well. */
const SEARCH_FROM = 2

/**
 * Slashie's notes as they are in GitHub, to read and to search. The pages are on
 * the left and the open one beside them. Where there is no room for both, an
 * open page has all of it, with a way back to the list.
 */
export function Wiki() {
  const params = useSearchParams()
  const view = useMemo(() => parseWikiView(params), [params])
  const { repo, q } = view
  const { row: tree, loading, error, retry } = useOpenRow({ id: repo, load: loadTree })
  const paths = useMemo(() => tree?.files.map((file) => file.path) ?? [], [tree])

  const isAsked = view.path !== '' || view.page !== ''
  const path =
    view.path || (view.page ? findPage(paths, view.page) : startPage(paths))
  const list = { repo, q }

  return (
    <section className="stack is-wiki">
      <Header
        title="Wiki"
        hasSearch
        actions={
          <Segmented
            label="Notes"
            value={repo}
            options={REPOS}
            onChange={(next) => showFilters(wikiPath({ repo: next }))}
          />
        }
      />
      {error ? (
        <LoadError onRetry={retry}>
          The list of pages could not be loaded. {codeWords(error)}
        </LoadError>
      ) : null}
      <div className="wiki" data-open={isAsked || undefined}>
        <div className="wiki-side">
          <FilterToolbar
            label="Wiki"
            value={q}
            read={(data) => {
              const next = data.has('q') ? String(data.get('q')).trim() : q
              return { value: next, path: wikiPath({ ...view, q: next }) }
            }}
            search={{ name: 'q', value: q, label: 'Search the pages' }}
            filters={[]}
          />
          <nav className="card" aria-label="Pages">
            {loading ? <TreeWait /> : null}
            {q.length >= SEARCH_FROM ? (
              <WikiFound repo={repo} query={q} openPath={isAsked ? path : null} />
            ) : tree ? (
              <WikiTree repo={repo} paths={paths} openPath={path} />
            ) : null}
          </nav>
        </div>
        <div className="wiki-open">
          <Link href={wikiPath(list)} className="link-button wiki-back">
            <ChevronLeft size={16} aria-hidden />
            {q ? 'All that was found' : 'All pages'}
          </Link>
          {path ? (
            <WikiFile key={`${repo}:${path}`} repo={repo} path={path} paths={paths} />
          ) : tree ? (
            <p className="card card-none">
              {view.page
                ? `There is no page with the name ${view.page}.`
                : 'There are no pages here yet.'}
            </p>
          ) : null}
        </div>
      </div>
    </section>
  )
}

function TreeWait() {
  return (
    <div className="list-wait" aria-busy>
      <p className="visually-hidden">Loading…</p>
      {Array.from({ length: 6 }, (_, row) => (
        <div key={row} aria-hidden>
          <span />
        </div>
      ))}
    </div>
  )
}

async function loadTree(
  repo: string,
): Promise<AdminWikiTreeQuery['adminWikiTree'] | null> {
  const { data } = await apolloClient.query<AdminWikiTreeQuery>({
    query: AdminWikiTree,
    variables: { repo },
    fetchPolicy: 'no-cache',
  })
  return data?.adminWikiTree ?? null
}
