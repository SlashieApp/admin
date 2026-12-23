'use client'

import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useCallback, useEffect, useMemo, useState } from 'react'

import { DataTable, type DataColumn } from '@/components/DataTable'
import { FilterToolbar } from '@/components/FilterToolbar'
import { TablePager } from '@/components/TablePager'
import { UndoNotice } from '@/components/UndoNotice'
import { formatWhen } from '@/lib/dossier'
import {
  adjustFeedbackSummary,
  categoryLabel,
  feedbackFilterKey,
  feedbackFiltersFromForm,
  feedbackMailto,
  feedbackPath,
  feedbackPreview,
  feedbackStatusLabel,
  FEEDBACK_CATEGORIES,
  FEEDBACK_STATUSES,
  parseFeedbackListFilters,
  ratingLabel,
  sortFeedbacks,
  submitterHref,
  submitterLabel,
  type FeedbackDraftReply,
  type FeedbackListFilters,
  type FeedbackRow,
  type FeedbackStatus,
  type FeedbackSummary,
} from '@/lib/feedback'
import {
  listAdminFeedbacks,
  loadFeedbackDraftReply,
  loadFeedbackSummary,
  updateAdminFeedbackStatus,
} from '@/lib/feedbackInbox'
import { showFilters } from '@/lib/filterForm'
import { graphqlErrorMessage } from '@/lib/graphqlErrors'
import { nextSort } from '@/lib/listParams'
import { useListPage } from '@/lib/useListPage'
import { usePrefersReducedMotion } from '@/lib/usePrefersReducedMotion'
import { useStatusChange } from '@/lib/useStatusChange'

export function FeedbackInbox() {
  const params = useSearchParams()
  const filters = useMemo(() => parseFeedbackListFilters(params), [params])
  return <FeedbackPanel filters={filters} />
}

function FeedbackPanel({ filters }: { filters: FeedbackListFilters }) {
  const router = useRouter()
  const [summary, setSummary] = useState<FeedbackSummary | null>(null)
  const [cursorStack, setCursorStack] = useState<string[]>([])
  const reduceMotion = usePrefersReducedMotion()

  const load = useCallback(async () => {
    const [list, counts] = await Promise.all([
      listAdminFeedbacks({
        status: filters.status,
        category: filters.category,
        after: filters.after || null,
        first: filters.first,
      }),
      loadFeedbackSummary().catch(() => null),
    ])
    setSummary(counts)
    return list
  }, [filters.status, filters.category, filters.after, filters.first])
  const { rows, setRows, nextCursor, busy, error, retry } =
    useListPage<FeedbackRow>(load)

  const { change, notice, closeNotice } = useStatusChange<
    FeedbackStatus,
    FeedbackRow
  >({
    save: updateAdminFeedbackStatus,
    statusLabel: feedbackStatusLabel,
    rowLabel: submitterLabel,
    onSaved: (saved, previous) => {
      setRows(
        (current) =>
          current && current.map((row) => (row.id === saved.id ? saved : row)),
      )
      setSummary((current) =>
        adjustFeedbackSummary(current, previous, saved.status),
      )
    },
  })

  function go(next: Partial<FeedbackListFilters>, keepAfter = false) {
    const merged = { ...filters, ...next }
    if (!keepAfter && next.after === undefined) merged.after = ''
    router.push(feedbackPath(merged))
  }

  const visible = rows && sortFeedbacks(rows, filters)
  const filterKey = feedbackFilterKey(filters)
  const selected = filters.id
    ? (rows?.find((row) => row.id === filters.id) ?? null)
    : null

  useEffect(() => {
    if (!filters.id) return
    document.getElementById('feedback-detail')?.scrollIntoView({
      block: 'start',
      behavior: reduceMotion ? 'auto' : 'smooth',
    })
  }, [filters.id, reduceMotion])

  const allColumns: DataColumn<FeedbackRow>[] = [
    {
      key: 'submitter',
      header: 'From',
      sortKey: 'submitter',
      render: (row) => (
        <Link
          href={feedbackPath({ ...filters, id: row.id })}
          className="table-link"
        >
          {submitterLabel(row)}
        </Link>
      ),
    },
    {
      key: 'email',
      header: 'Email',
      sortKey: 'email',
      render: (row) => {
        const href = submitterHref(row)
        return href ? (
          <Link href={href} className="inline-link">
            {row.email}
          </Link>
        ) : (
          row.email
        )
      },
    },
    {
      key: 'category',
      header: 'Category',
      sortKey: 'category',
      render: (row) => categoryLabel(row.category),
    },
    {
      key: 'rating',
      header: 'Rating',
      sortKey: 'rating',
      render: (row) => ratingLabel(row.rating),
    },
    {
      key: 'status',
      header: 'Status',
      sortKey: 'status',
      render: (row) => (
        <FeedbackStatusMenu
          row={row}
          className="input table-select"
          onChange={change}
        />
      ),
    },
    {
      key: 'created',
      header: 'Sent',
      sortKey: 'created',
      render: (row) => formatWhen(row.createdAt),
    },
    {
      key: 'message',
      header: 'Message',
      render: (row) => feedbackPreview(row.message),
    },
  ]
  // The open message says the rest, and leaves the list less room.
  const columns = selected
    ? allColumns.filter((column) => BESIDE_A_MESSAGE.has(column.key))
    : allColumns

  return (
    <section className="stack">
      <div className="page-intro">
        <h1>Feedback</h1>
        <p className="muted">
          Bugs, ratings, ideas and comments people sent about Slashie. Choose
          one to read it and write back. A report about a person or a task is in{' '}
          <Link href="/reports" className="inline-link">
            Reports
          </Link>
          .
        </p>
      </div>

      <nav className="kpi-grid feedback-kpis" aria-label="Feedback counts">
        <SummaryMetric
          label="Total"
          value={summary?.total}
          href={feedbackPath({ ...filters, status: 'ALL', after: '' })}
          active={filters.status === 'ALL'}
        />
        <SummaryMetric
          label="Open"
          value={summary?.open}
          href={feedbackPath({ ...filters, status: 'OPEN', after: '' })}
          active={filters.status === 'OPEN'}
        />
        <SummaryMetric
          label="Reviewed"
          value={summary?.reviewed}
          href={feedbackPath({ ...filters, status: 'REVIEWED', after: '' })}
          active={filters.status === 'REVIEWED'}
        />
        <SummaryMetric
          label="Replied"
          value={summary?.replied}
          href={feedbackPath({ ...filters, status: 'REPLIED', after: '' })}
          active={filters.status === 'REPLIED'}
        />
      </nav>

      <FilterToolbar
        value={filterKey}
        read={(data) => {
          const next = feedbackFiltersFromForm(data, filters)
          return { value: feedbackFilterKey(next), path: feedbackPath(next) }
        }}
        onClear={
          filterKey === feedbackPath()
            ? undefined
            : () => showFilters(feedbackPath())
        }
      >
        <label className="field">
          Status
          <select className="input" name="status" defaultValue={filters.status}>
            <option value="ALL">Any</option>
            {FEEDBACK_STATUSES.map((status) => (
              <option key={status} value={status}>
                {feedbackStatusLabel(status)}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Category
          <select
            className="input"
            name="category"
            defaultValue={filters.category}
          >
            <option value="ALL">Any</option>
            {FEEDBACK_CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {categoryLabel(category)}
              </option>
            ))}
          </select>
        </label>
      </FilterToolbar>

      <div className={selected ? 'layout-split has-selection' : 'layout-split'}>
        <DataTable
          rows={visible}
          columns={columns}
          rowKey={(row) => row.id}
          selectedKey={filters.id}
          sort={filters.sort}
          dir={filters.dir}
          onSort={(key) => go(nextSort(filters.sort, filters.dir, key), true)}
          loading={busy}
          error={error}
          onRetry={retry}
          empty={
            filterKey === feedbackPath({ status: 'OPEN' })
              ? 'No open feedback.'
              : 'No feedback for this filter.'
          }
          renderCard={(row) => (
            <FeedbackCard
              row={row}
              href={feedbackPath({ ...filters, id: row.id })}
              selected={filters.id === row.id}
            />
          )}
          footer={
            <TablePager
              shown={visible?.length ?? 0}
              fetched={rows?.length ?? 0}
              pageSize={filters.first}
              hasNext={Boolean(nextCursor)}
              hasPrev={Boolean(filters.after)}
              onPageSize={(first) => {
                setCursorStack([])
                go({ first, after: '' })
              }}
              onNext={() => {
                if (!nextCursor) return
                setCursorStack((stack) => [...stack, filters.after])
                go({ after: nextCursor }, true)
              }}
              onPrev={() => {
                const prev = cursorStack.at(-1) ?? ''
                setCursorStack((stack) => stack.slice(0, -1))
                go({ after: prev }, true)
              }}
              onFirst={() => {
                setCursorStack([])
                go({ after: '' })
              }}
            />
          }
        />
        <FeedbackDetail row={selected} filters={filters} onChange={change} />
      </div>

      <UndoNotice notice={notice} onClose={closeNotice} />
    </section>
  )
}

const BESIDE_A_MESSAGE = new Set(['submitter', 'category', 'status', 'created'])

type ChangeFeedback = (
  row: FeedbackRow,
  next: FeedbackStatus,
) => Promise<boolean>

function FeedbackStatusPill({ status }: { status: FeedbackStatus }) {
  const tone =
    status === 'OPEN' ? ' pill-warn' : status === 'REPLIED' ? ' pill-ok' : ''
  return (
    <span className={`pill${tone}`}>{feedbackStatusLabel(status)}</span>
  )
}

/** Saves the moment one is chosen, and shows the choice while it saves. */
function FeedbackStatusMenu({
  row,
  className,
  onChange,
}: {
  row: FeedbackRow
  className: string
  onChange: ChangeFeedback
}) {
  const [saving, setSaving] = useState<FeedbackStatus | null>(null)

  async function set(next: FeedbackStatus) {
    if (saving) return
    setSaving(next)
    await onChange(row, next)
    setSaving(null)
  }

  return (
    <select
      className={className}
      value={saving ?? row.status}
      aria-disabled={saving !== null}
      aria-label={`Status of the message from ${submitterLabel(row)}`}
      onChange={(event) => void set(event.target.value as FeedbackStatus)}
    >
      {FEEDBACK_STATUSES.map((status) => (
        <option key={status} value={status}>
          {feedbackStatusLabel(status)}
        </option>
      ))}
    </select>
  )
}

function FeedbackCard({
  row,
  href,
  selected,
}: {
  row: FeedbackRow
  href: string
  selected: boolean
}) {
  return (
    <>
      <div className="card-top">
        <Link
          href={href}
          className="table-link"
          aria-current={selected ? 'page' : undefined}
        >
          {submitterLabel(row)}
        </Link>
        <FeedbackStatusPill status={row.status} />
      </div>
      <p className="meta">
        {categoryLabel(row.category)} · {ratingLabel(row.rating)} · {row.email}
      </p>
      <p>{feedbackPreview(row.message)}</p>
    </>
  )
}

function FeedbackDetail({
  row,
  filters,
  onChange,
}: {
  row: FeedbackRow | null
  filters: FeedbackListFilters
  onChange: ChangeFeedback
}) {
  if (!row) {
    return (
      <aside id="feedback-detail" className="section sticky-detail">
        <h2>Nothing chosen</h2>
        <p className="muted">
          Choose a message to read all of it, with a reply ready to send.
        </p>
      </aside>
    )
  }

  const href = submitterHref(row)

  return (
    <aside id="feedback-detail" className="section sticky-detail">
      <div className="card-top">
        <h2>{submitterLabel(row)}</h2>
        <FeedbackStatusPill status={row.status} />
      </div>
      <dl className="kv is-rows">
        <div>
          <dt>Category</dt>
          <dd>{categoryLabel(row.category)}</dd>
        </div>
        <div>
          <dt>Rating</dt>
          <dd>{ratingLabel(row.rating)}</dd>
        </div>
        <div>
          <dt>Email</dt>
          <dd>
            {href ? (
              <Link href={href} className="inline-link">
                {row.email}
              </Link>
            ) : (
              row.email
            )}
          </dd>
        </div>
        <div>
          <dt>Name</dt>
          <dd>{row.name?.trim() || '—'}</dd>
        </div>
        <div>
          <dt>Sent</dt>
          <dd>{formatWhen(row.createdAt)}</dd>
        </div>
        <div>
          <dt>Automatic thank you email</dt>
          <dd>
            {row.ackEmailSentAt ? formatWhen(row.ackEmailSentAt) : 'Not sent'}
          </dd>
        </div>
      </dl>
      {row.pageUrl ? (
        <p className="meta">
          Sent from: <PageLink href={row.pageUrl} />
        </p>
      ) : null}
      {row.userAgent ? <p className="meta">Browser: {row.userAgent}</p> : null}
      <p className="feedback-message">{row.message}</p>
      <label className="field">
        Status
        <FeedbackStatusMenu row={row} className="input" onChange={onChange} />
      </label>
      <DraftReplyPanel row={row} />
      <p className="meta">
        <Link href={feedbackPath({ ...filters, id: null })} className="inline-link">
          Close this message
        </Link>
      </p>
    </aside>
  )
}

function DraftReplyPanel({ row }: { row: FeedbackRow }) {
  const [draft, setDraft] = useState<FeedbackDraftReply | null>(null)
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    async function load() {
      setBusy(true)
      setError(null)
      setDraft(null)
      try {
        const next = await loadFeedbackDraftReply(row.id)
        if (!cancelled) setDraft(next)
      } catch (err) {
        if (!cancelled) setError(graphqlErrorMessage(err))
      } finally {
        if (!cancelled) setBusy(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [row.id])

  async function copy(label: string, value: string) {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(label)
      window.setTimeout(() => setCopied(null), 1800)
    } catch {
      setCopied(null)
      setError('Could not copy. Select the text and copy it instead.')
    }
  }

  const mailto = draft
    ? feedbackMailto({
        to: row.email,
        subject: draft.subject,
        body: draft.bodyText,
      })
    : null

  return (
    <div className="stack sub-section">
      <h3>Reply</h3>
      <p className="muted">
        Nothing is sent from here. Open the reply in your email app, or copy it.
        Copy a long one, as some email apps cut it short.
      </p>
      {busy ? <p className="muted">Loading the reply…</p> : null}
      {error ? <p className="banner banner-error">{error}</p> : null}
      {draft ? (
        <>
          <label className="field">
            Subject
            <input
              className="input"
              readOnly
              value={draft.subject}
              aria-label="Subject of the reply"
            />
          </label>
          <label className="field">
            Message
            <textarea
              className="textarea"
              readOnly
              value={draft.bodyText}
              aria-label="Message of the reply"
            />
          </label>
          <div className="confirm-actions">
            <button
              type="button"
              className="btn"
              onClick={() => void copy('subject', draft.subject)}
            >
              Copy subject
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => void copy('message', draft.bodyText)}
            >
              Copy message
            </button>
            {mailto ? (
              <a className="btn btn-primary" href={mailto}>
                Open in email app
              </a>
            ) : null}
          </div>
          <p className="meta" role="status">
            {copied ? `Copied the ${copied}.` : ''}
          </p>
        </>
      ) : null}
    </div>
  )
}

function SummaryMetric({
  label,
  value,
  href,
  active,
}: {
  label: string
  value: number | undefined
  href: string
  active: boolean
}) {
  return (
    <Link
      href={href}
      className={active ? 'metric is-link is-active' : 'metric is-link'}
      aria-current={active ? 'page' : undefined}
    >
      <p className="metric-label">{label}</p>
      <p className="metric-value">{value ?? '—'}</p>
    </Link>
  )
}

function PageLink({ href }: { href: string }) {
  const absolute = href.startsWith('http://') || href.startsWith('https://')
  if (absolute) {
    return (
      <a className="inline-link" href={href} target="_blank" rel="noreferrer">
        {href}
      </a>
    )
  }
  return <span>{href}</span>
}
