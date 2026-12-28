'use client'

import type { AdminWikiSearchQuery } from '@codegen/schema'
import { ChevronRight } from 'lucide-react'
import Link from 'next/link'
import { useMemo, useState } from 'react'

import { LoadError } from '@/components/LoadError'
import { AdminWikiSearch } from '@/graphql/operations'
import { apolloClient } from '@/lib/apollo'
import { countWords } from '@/lib/dossier'
import { codeWords } from '@/lib/githubErrors'
import { useOpenRow } from '@/lib/useOpenRow'
import {
  foldersOf,
  folderWords,
  markedParts,
  wikiName,
  wikiPath,
  wikiTree,
  type WikiFolder,
  type WikiRepo,
} from '@/lib/wiki'

/** All the pages in their folders. The folders of the open page are open. */
export function WikiTree({
  repo,
  paths,
  openPath,
}: {
  repo: WikiRepo
  paths: readonly string[]
  openPath: string | null
}) {
  const root = useMemo(() => wikiTree(paths), [paths])
  const [shown, setShown] = useState<{ path: string | null; open: readonly string[] }>({
    path: null,
    open: [],
  })
  // Another page opens its own folders. What someone opened by hand stays open.
  if (openPath !== shown.path) {
    setShown({
      path: openPath,
      open: [...shown.open, ...foldersOf(openPath ?? '')],
    })
  }

  function toggle(path: string) {
    setShown(({ open, ...rest }) => ({
      ...rest,
      open: open.includes(path)
        ? open.filter((one) => one !== path)
        : [...open, path],
    }))
  }

  return (
    <FolderRows
      folder={root}
      repo={repo}
      openPath={openPath}
      open={shown.open}
      onToggle={toggle}
    />
  )
}

function FolderRows({
  folder,
  ...rest
}: {
  folder: WikiFolder
  repo: WikiRepo
  openPath: string | null
  open: readonly string[]
  onToggle: (path: string) => void
}) {
  const { repo, openPath, open, onToggle } = rest
  return (
    <ul className="wiki-tree">
      {folder.folders.map((inside) => {
        const isOpen = open.includes(inside.path)
        return (
          <li key={inside.path}>
            <button
              type="button"
              className="wiki-row wiki-folder"
              aria-expanded={isOpen}
              onClick={() => onToggle(inside.path)}
            >
              <ChevronRight size={14} aria-hidden />
              <span>{wikiName(inside.name)}</span>
            </button>
            {isOpen ? <FolderRows folder={inside} {...rest} /> : null}
          </li>
        )
      })}
      {folder.files.map((path) => (
        <li key={path}>
          <Link
            href={wikiPath({ repo, path })}
            className="wiki-row"
            aria-current={path === openPath ? 'page' : undefined}
          >
            <span>{wikiName(path)}</span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

/** The pages that hold every word of a search, the best first. */
export function WikiFound({
  repo,
  query,
  openPath,
}: {
  repo: WikiRepo
  query: string
  openPath: string | null
}) {
  const { row: matches, loading, error, retry } = useOpenRow({
    id: `${repo}:${query}`,
    load: loadMatches,
  })
  return (
    <>
      <p className="card-none" role="status">
        {matches
          ? matches.length > 0
            ? countWords(matches.length, 'page')
            : 'No page has all of these words.'
          : loading
            ? 'Searching…'
            : ''}
      </p>
      {error ? (
        <LoadError onRetry={retry}>
          The search did not work. {codeWords(error)}
        </LoadError>
      ) : null}
      <ul className="wiki-found">
        {matches?.map(({ path, title, excerpts }) => (
          <li key={path}>
            <Link
              href={wikiPath({ repo, path, q: query })}
              className="row-name"
              aria-current={path === openPath ? 'page' : undefined}
            >
              {title}
            </Link>
            <span className="meta">{folderWords(path)}</span>
            {excerpts.map((line, index) => (
              <p key={index}>
                {markedParts(line, query).map((part, at) =>
                  part.isFound ? (
                    <mark key={at}>{part.text}</mark>
                  ) : (
                    <span key={at}>{part.text}</span>
                  ),
                )}
              </p>
            ))}
          </li>
        ))}
      </ul>
    </>
  )
}

async function loadMatches(
  key: string,
): Promise<AdminWikiSearchQuery['adminWikiSearch'] | null> {
  const [repo = '', ...words] = key.split(':')
  const { data } = await apolloClient.query<AdminWikiSearchQuery>({
    query: AdminWikiSearch,
    variables: { repo, query: words.join(':') },
    fetchPolicy: 'no-cache',
  })
  return data?.adminWikiSearch ?? null
}
