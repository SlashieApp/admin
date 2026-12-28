'use client'

import { RefreshCw, Sparkles } from 'lucide-react'

import { Card } from '@/components/Card'
import { LoadError } from '@/components/LoadError'
import { shortWhen } from '@/lib/dossier'
import { codeWords } from '@/lib/githubErrors'
import { progressId, reportOf, type ProgressReport } from '@/lib/progress'
import { useWeeklyAnalysis, type WeeklyAnalysis } from '@/lib/useWeeklyAnalysis'

type Analysis = NonNullable<WeeklyAnalysis['analysis']>

/**
 * What the AI makes of all the progress pages: what to do first, and what could
 * go wrong. The API writes a new one each week.
 */
export function WeeklyAnalysisCard({
  reports,
}: {
  /** To link a point to its part of the work. Empty until they are there. */
  reports: readonly ProgressReport[]
}) {
  const { weekly, error, isWriting, retry, refresh } = useWeeklyAnalysis()
  const analysis = weekly?.analysis

  return (
    <Card
      title="This week"
      icon={Sparkles}
      after={
        analysis ? (
          <span className="meta">written {shortWhen(analysis.generatedAt)}</span>
        ) : null
      }
      beside={
        weekly ? (
          <button
            type="button"
            className="btn btn-small"
            aria-disabled={isWriting || undefined}
            onClick={() => {
              if (!isWriting) void refresh()
            }}
          >
            <RefreshCw size={15} aria-hidden />
            {isWriting ? 'Writing…' : analysis ? 'Write it again' : 'Write it now'}
          </button>
        ) : null
      }
    >
      {error ? (
        <LoadError onRetry={retry}>
          The analysis could not be loaded. {error}
        </LoadError>
      ) : null}
      {weekly?.state === 'FAILED' && !isWriting ? (
        <LoadError onRetry={() => void refresh()}>
          The last try to write one failed.{' '}
          {codeWords(weekly.error ?? 'ANALYSIS_FAILED')}
        </LoadError>
      ) : null}
      <p role="status" className={isWriting ? 'card-say' : 'visually-hidden'}>
        {isWriting
          ? `A new one is being written. That takes a minute or so.${
              analysis ? ' Until then this is the one before.' : ''
            }`
          : ''}
      </p>
      {!weekly && !error ? <WeekWait /> : null}
      {weekly && !analysis && !isWriting && weekly.state !== 'FAILED' ? (
        <p className="card-none">None has been written yet.</p>
      ) : null}
      {analysis ? <Week analysis={analysis} reports={reports} /> : null}
    </Card>
  )
}

function Week({
  analysis: { summary, priorities, risks },
  reports,
}: {
  analysis: Analysis
  reports: readonly ProgressReport[]
}) {
  return (
    <>
      <p className="week-sum">{summary}</p>
      <div className="week">
        <section aria-labelledby="week-first">
          <h3 id="week-first">What to do first</h3>
          <ol>
            {priorities.map(({ title, why, nextStep, domain }) => (
              <li key={title}>
                <strong>{title}</strong>
                <p>{why}</p>
                <p>
                  <span className="week-next">Next step:</span> {nextStep}
                </p>
                <PartLink report={reportOf(domain, reports)} />
              </li>
            ))}
          </ol>
        </section>
        {risks.length > 0 ? (
          <section aria-labelledby="week-risks">
            <h3 id="week-risks">What could go wrong</h3>
            <ul>
              {risks.map(({ title, why, domain }) => (
                <li key={title}>
                  <strong>{title}</strong>
                  <p>{why}</p>
                  <PartLink report={reportOf(domain, reports)} />
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
      <p className="card-note">
        Written by AI from the progress pages below. Check it before you act on
        it.
      </p>
    </>
  )
}

function PartLink({ report }: { report: ProgressReport | null }) {
  if (!report) return null
  return (
    <a className="quiet-link" href={`#${progressId(report.path)}`}>
      {report.title}
    </a>
  )
}

function WeekWait() {
  return (
    <div aria-busy className="week-wait">
      <p className="visually-hidden">Loading…</p>
      <div className="skeleton-card" />
    </div>
  )
}
