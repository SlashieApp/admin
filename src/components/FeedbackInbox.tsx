'use client'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useEffect, useMemo, useRef, useState } from 'react'

import { CardTable, type DataColumn } from '@/components/DataTable'
import { FilterToolbar } from '@/components/FilterToolbar'
import { Header } from '@/components/Header'
import { InboxTabs } from '@/components/InboxTabs'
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
  loadAdminFeedback,
  loadFeedbackDraftReply,
  loadFeedbackSummary,
  updateAdminFeedbackStatus,
} from '@/lib/feedbackInbox'
import { filterOn, type Filter } from '@/lib/filterFields'
import { showFilters } from '@/lib/filterForm'
import { graphqlErrorMessage } from '@/lib/graphqlErrors'
import { listPages, toListTop } from '@/lib/listPages'
import { nextSort } from '@/lib/listParams'
import { publicPageUrl } from '@/lib/publicLinks'
import { useListPage } from '@/lib/useListPage'
import { useOpenRow } from '@/lib/useOpenRow'
import { usePrefersReducedMotion } from '@/lib/usePrefersReducedMotion'
import { useStatusChange } from '@/lib/useStatusChange'

export function FeedbackInbox() {
  const params = useSearchParams()
  const filters = useMemo(() => parseFeedbackListFilters(params), [params])
  return <FeedbackPanel filters={filters} />
}

function FeedbackPanel({ filters }: { filters: FeedbackListFilters }) {
  const [summary, setSummary] = useState<FeedbackSummary | null>(null)
  const reduceMotion = usePrefersReducedMotion()

  const { rows, setRows, nextCursor, busy, isOld, error, retry } =
    useListPage<FeedbackRow>(
      feedbackPath({ ...filters, id: null, sort: '' }),
      async () => {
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
      },
    )
  const open = useOpenRow<FeedbackRow>({
    id: filters.id,
    rows,
    load: loadAdminFeedback,
  })

  const { change, notice, closeNotice } = useStatusChange<
    FeedbackStatus,
    FeedbackRow
  >({
    save: updateAdminFeedbackStatus,
    statusLabel: feedbackStatusLabel,
    rowLabel: submitterLabel,
    onSaved: (saved, previous) => {
      setRows((current) =>
        current.map((row) => (row.id === saved.id ? saved : row)),
      )
      open.replace(saved)
      setSummary((current) =>
        adjustFeedbackSummary(current, previous, saved.status),
      )
    },
  })

  /** A change starts at the first page again, unless it says which page. */
  function go(next: Partial<FeedbackListFilters>) {
    showFilters(feedbackPath({ ...filters, after: '', ...next }))
  }

  const pages = listPages({
    list: feedbackPath({ ...filters, id: null, after: '', sort: '' }),
    after: filters.after,
    nextCursor,
    show: (after) => {
      go({ after })
      toListTop()
    },
  })

  const visible = rows && sortFeedbacks(rows, filters)
  const filterKey = feedbackFilterKey(filters)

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
  const columns = filters.id
    ? allColumns.filter((column) => BESIDE_A_MESSAGE.has(column.key))
    : allColumns

  return (
    <section className="stack">
      <Header title="Inbox">
        <InboxTabs open="feedback" />
        <p>
          Bugs, ratings, ideas and comments people sent about Slashie. Choose
          one to read it and write back.
        </p>
      </Header>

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
        label="Feedback"
        value={filterKey}
        read={(data) => {
          const next = feedbackFiltersFromForm(data, filters)
          return { value: feedbackFilterKey(next), path: feedbackPath(next) }
        }}
        filters={feedbackFilters(filters)}
      />

      <div className={filters.id ? 'layout-split has-selection' : undefined}>
        <CardTable
          rows={visible}
          columns={columns}
          rowKey={(row) => row.id}
          selectedKey={filters.id}
          sort={filters.sort}
          dir={filters.dir}
          onSort={(key) => go({ ...nextSort(filters.sort, filters.dir, key), after: filters.after })}
          loading={isOld}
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
              words={busy ? 'loading…' : undefined}
              waiting={isOld}
              pageSize={filters.first}
              onPageSize={(first) => go({ first })}
              {...pages}
            />
          }
        />
        {filters.id ? (
          <aside id="feedback-detail" className="section sticky-detail">
            {open.row ? (
              <FeedbackDetail
                row={open.row}
                filters={filters}
                onChange={change}
              />
            ) : (
              <NoMessage open={open} />
            )}
          </aside>
        ) : null}
      </div>

      <UndoNotice notice={notice} onClose={closeNotice} />
    </section>
  )
}

function feedbackFilters({ status, category }: FeedbackListFilters): Filter[] {
  const statusLabel = status === 'ALL' ? null : feedbackStatusLabel(status)
  const kindLabel = category === 'ALL' ? null : categoryLabel(category)
  return [
    {
      name: 'Status',
      on: filterOn([statusLabel, 'status']),
      fields: [
        {
          kind: 'choice',
          name: 'status',
          label: 'Status',
          value: status === 'ALL' ? '' : status,
          options: FEEDBACK_STATUSES.map((value) => ({
            value,
            label: feedbackStatusLabel(value),
          })),
        },
      ],
    },
    {
      name: 'Category',
      on: filterOn([kindLabel, 'category']),
      fields: [
        {
          kind: 'choice',
          name: 'category',
          label: 'Category',
          value: category === 'ALL' ? '' : category,
          options: FEEDBACK_CATEGORIES.map((value) => ({
            value,
            label: categoryLabel(value),
          })),
        },
      ],
    },
  ]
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

/**
 * Saves the moment one is chosen, and shows the choice while it saves. The
 * arrow keys pass each status on the way to the right one, so from the keyboard
 * it saves on Enter or on leaving the field.
 */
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
  /** Chosen with the arrow keys and not saved yet. */
  const [held, setHeld] = useState<FeedbackStatus | null>(null)
  const byKeyboard = useRef(false)

  async function save(next: FeedbackStatus) {
    setHeld(null)
    if (saving || next === row.status) return
    setSaving(next)
    await onChange(row, next)
    setSaving(null)
  }

  return (
    <>
      <select
        className={className}
        value={saving ?? held ?? row.status}
        aria-disabled={saving !== null}
        aria-label={`Status of the message from ${submitterLabel(row)}`}
        onPointerDown={() => {
          byKeyboard.current = false
        }}
        onKeyDown={(event) => {
          byKeyboard.current = true
          if (held === null) return
          if (event.key === 'Escape') setHeld(null)
          if (event.key !== 'Enter') return
          event.preventDefault()
          void save(held)
        }}
        onBlur={() => {
          if (held !== null) void save(held)
        }}
        onChange={(event) => {
          const next = event.target.value as FeedbackStatus
          if (byKeyboard.current) setHeld(next)
          else void save(next)
        }}
      >
        {FEEDBACK_STATUSES.map((status) => (
          <option key={status} value={status}>
            {feedbackStatusLabel(status)}
          </option>
        ))}
      </select>
      <span className="field-hint" role="status">
        {held !== null && held !== row.status ? 'Press Enter to save' : ''}
      </span>
    </>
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

/** What the link names is not here (yet). */
function NoMessage({
  open,
}: {
  open: ReturnType<typeof useOpenRow<FeedbackRow>>
}) {
  if (open.loading) return <p className="muted">Loading the message…</p>
  if (open.error) {
    return (
      <div className="banner banner-error load-error" role="alert">
        <p>This message could not be loaded. {open.error}</p>
        <button type="button" className="btn" onClick={open.retry}>
          Try again
        </button>
      </div>
    )
  }
  return (
    <>
      <h2>Message not found</h2>
      <p className="muted">
        It has been deleted, or the link is not complete. Choose another one
        from the list.
      </p>
    </>
  )
}

function FeedbackDetail({
  row,
  filters,
  onChange,
}: {
  row: FeedbackRow
  filters: FeedbackListFilters
  onChange: ChangeFeedback
}) {
  const href = submitterHref(row)

  return (
    <>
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
    </>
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
  const page = publicPageUrl(href)
  if (!page) return <span>{href}</span>
  return (
    <a className="inline-link" href={page} target="_blank" rel="noreferrer">
      {page}
    </a>
  )
}
