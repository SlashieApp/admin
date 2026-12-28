'use client'

import type { AdminWikiFileQuery } from '@codegen/schema'
import { ExternalLink } from 'lucide-react'
import { useEffect, useMemo } from 'react'

import { LoadError } from '@/components/LoadError'
import { WikiMarkdown } from '@/components/WikiMarkdown'
import { AdminWikiFile } from '@/graphql/operations'
import { apolloClient } from '@/lib/apollo'
import { codeWords } from '@/lib/githubErrors'
import { useOpenRow } from '@/lib/useOpenRow'
import { usePageTitle } from '@/lib/usePageTitle'
import {
  folderWords,
  propertyName,
  withoutTitle,
  type WikiRepo,
} from '@/lib/wiki'
import { wikiLinks } from '@/lib/wikiLinks'

type File = AdminWikiFileQuery['adminWikiFile']

/** One page: its name, what its first lines say of it, and its text. */
export function WikiFile({
  repo,
  path,
  paths,
}: {
  repo: WikiRepo
  path: string
  /** Every page there is, to know where a link goes. */
  paths: readonly string[]
}) {
  const { row: file, error, retry } = useOpenRow({
    id: `${repo}:${path}`,
    load: loadFile,
  })
  usePageTitle(file?.title)

  if (error) {
    return (
      <LoadError onRetry={retry}>
        This page could not be loaded. {codeWords(error)}
      </LoadError>
    )
  }
  if (!file) {
    return (
      <div className="card wiki-wait" aria-busy>
        <p className="visually-hidden">Loading the page…</p>
        <div className="skeleton-card" />
      </div>
    )
  }
  return <FileText file={file} paths={paths} />
}

function FileText({ file, paths }: { file: File; paths: readonly string[] }) {
  const { repo, path, title, properties, body, url } = file
  const links = useMemo(
    () => wikiLinks({ repo, path, paths, url }),
    [repo, path, paths, url],
  )

  // The browser looked for the heading before the page was here.
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1))
    if (id) document.getElementById(id)?.scrollIntoView()
  }, [])

  // The name is over the page already.
  const facts = properties.filter(({ name }) => name.toLowerCase() !== 'title')

  return (
    <article className="card">
      <header className="doc-head">
        <p className="meta">{folderWords(path)}</p>
        <h2>{title}</h2>
        {facts.length > 0 ? (
          <dl className="doc-facts">
            {facts.map(({ name, values }) => (
              <div key={name}>
                <dt>{propertyName(name)}</dt>
                {values.length > 0 ? (
                  values.map((value, index) => <dd key={index}>{value}</dd>)
                ) : (
                  <dd>empty</dd>
                )}
              </div>
            ))}
          </dl>
        ) : null}
      </header>
      <div className="doc">
        <WikiMarkdown text={withoutTitle(body, title)} links={links} />
      </div>
      <p className="card-note">
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="link-button doc-out"
        >
          See it on GitHub
          <ExternalLink size={14} aria-hidden />
        </a>
      </p>
    </article>
  )
}

async function loadFile(key: string): Promise<File | null> {
  const [repo = '', ...rest] = key.split(':')
  const { data } = await apolloClient.query<AdminWikiFileQuery>({
    query: AdminWikiFile,
    variables: { repo, path: rest.join(':') },
    fetchPolicy: 'no-cache',
  })
  return data?.adminWikiFile ?? null
}
