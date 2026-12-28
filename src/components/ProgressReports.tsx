'use client'

import type { AdminProgressQuery } from '@codegen/schema'
import { Check, Circle, Minus } from 'lucide-react'
import Link from 'next/link'

import { Card } from '@/components/Card'
import { Header } from '@/components/Header'
import { LoadError } from '@/components/LoadError'
import { StateWord } from '@/components/StateWord'
import { WeeklyAnalysisCard } from '@/components/WeeklyAnalysisCard'
import { WikiMarkdown } from '@/components/WikiMarkdown'
import { AdminProgress } from '@/graphql/operations'
import { apolloClient } from '@/lib/apollo'
import { shortWhen } from '@/lib/dossier'
import { codeWords } from '@/lib/githubErrors'
import { inboxPath } from '@/lib/inboxAddress'
import {
  boxesWords,
  priorityWords,
  progressId,
  progressStatus,
  progressSummary,
  updatedWords,
  type Progress,
  type ProgressItem,
  type ProgressReport,
} from '@/lib/progress'
import { useOpenRow } from '@/lib/useOpenRow'
import { wikiPath } from '@/lib/wiki'
import type { WikiLinks } from '@/lib/wikiMarkdown'

/** The page is found by its name once the wiki is open: nobody has its files here. */
const LINKS: WikiLinks = {
  linkTo: (page, heading) => (page ? wikiPath({ page }, heading) : null),
  hrefTo: (url) => (/^https:\/\//.test(url) ? url : null),
}

/** How the work on Slashie is going, part by part, from the wiki. */
export function ProgressReports() {
  const {
    row: progress,
    loading,
    error,
    retry,
  } = useOpenRow({ id: 'progress', load: loadProgress })
  const reports = progress?.reports ?? []

  return (
    <section className="stack">
      <Header title="Reports">
        <p>
          How the work on Slashie is going, from the progress pages of the wiki.
          Reports that people send in are in the{' '}
          <Link href={inboxPath({ tab: 'reports' })} className="inline-link">
            Inbox
          </Link>
          .
        </p>
      </Header>

      <WeeklyAnalysisCard reports={reports} />

      {error ? (
        <LoadError onRetry={retry}>
          The progress pages could not be loaded. {codeWords(error)}
        </LoadError>
      ) : null}
      {loading ? <ReportsWait /> : null}
      {progress ? (
        <>
          <p className="meta" role="status">
            {reports.length > 0
              ? `${progressSummary(reports)}. Read from GitHub ${shortWhen(progress.fetchedAt)}.`
              : 'There are no progress pages in the wiki yet.'}
          </p>
          <div className="work">
            {reports.map((report) => (
              <Part key={report.path} report={report} />
            ))}
          </div>
        </>
      ) : null}
    </section>
  )
}

function Part({ report }: { report: ProgressReport }) {
  const { path, title, status, summary, isOld, doneLately } = report
  const state = progressStatus(status)
  const updated = updatedWords(report)
  return (
    <div id={progressId(path)} className="work-part">
      <Card
        title={title}
        after={<StateWord tone={state.tone}>{state.words}</StateWord>}
        beside={<span className="meta">{priorityWords(report.priority)}</span>}
      >
        {summary ? (
          <p className="work-sum">
            <WikiMarkdown inline text={summary} links={LINKS} />
          </p>
        ) : null}
        <Boxes report={report} />
        <Items name="Blocked" items={report.blocked} />
        <Items name="Now" items={report.now} />
        <Items name="Next" items={report.next} />
        {doneLately.length > 0 ? (
          <details className="disclosure card-fold">
            <summary>Done lately ({doneLately.length})</summary>
            <ItemList items={doneLately} />
          </details>
        ) : null}
        <p className="card-note work-foot">
          <span>
            {updated}
            {isOld ? (
              <>
                {updated ? ' · ' : ''}
                <StateWord tone="warn">Not updated lately</StateWord>
              </>
            ) : null}
          </span>
          <Link href={wikiPath({ path })} className="link-button">
            Open the page
          </Link>
        </p>
      </Card>
    </div>
  )
}

/** How far it is. The words say it, and the line shows it. */
function Boxes({ report }: { report: ProgressReport }) {
  const words = boxesWords(report)
  if (!words) return null
  const share = (100 * report.boxesDone) / report.boxesTotal
  return (
    <div className="work-boxes">
      <span className="work-line" aria-hidden>
        <span style={{ width: `${share}%` }} />
      </span>
      <span>{words}</span>
    </div>
  )
}

function Items({ name, items }: { name: string; items: readonly ProgressItem[] }) {
  if (items.length === 0) return null
  return (
    <div className="work-items">
      <h3>{name}</h3>
      <ItemList items={items} />
    </div>
  )
}

function ItemList({ items }: { items: readonly ProgressItem[] }) {
  return (
    <ul className="work-list">
      {items.map(({ text, done }, index) => {
        const Icon = done === null ? Minus : done ? Check : Circle
        return (
          <li key={index} className={done ? 'is-done' : undefined}>
            <Icon size={14} aria-hidden />
            <span>
              {done ? <span className="visually-hidden">Done: </span> : null}
              <WikiMarkdown inline text={text} links={LINKS} />
            </span>
          </li>
        )
      })}
    </ul>
  )
}

function ReportsWait() {
  return (
    <div className="work" aria-busy>
      <p className="visually-hidden">Loading…</p>
      {Array.from({ length: 4 }, (_, index) => (
        <div key={index} className="card work-wait">
          <div className="skeleton-card" />
        </div>
      ))}
    </div>
  )
}

async function loadProgress(): Promise<Progress | null> {
  const { data } = await apolloClient.query<AdminProgressQuery>({
    query: AdminProgress,
    fetchPolicy: 'no-cache',
  })
  return data?.adminProgress ?? null
}
