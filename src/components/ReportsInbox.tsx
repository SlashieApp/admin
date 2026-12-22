'use client'

import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import {
  type MouseEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'

import { DataTable, type DataColumn } from '@/components/DataTable'
import { FilterToolbar } from '@/components/FilterToolbar'
import { TablePager } from '@/components/TablePager'
import { UndoNotice } from '@/components/UndoNotice'
import { formatWhen } from '@/lib/dossier'
import { feedbackPreview } from '@/lib/feedback'
import { showFilters } from '@/lib/filterForm'
import { nextSort } from '@/lib/listParams'
import {
  listAdminReports,
  updateAdminReportStatus,
} from '@/lib/reportInbox'
import {
  isReportSettled,
  parseReportListFilters,
  reportFilterKey,
  reportFiltersFromForm,
  reportReasonLabel,
  reporterHref,
  reporterLabel,
  reportsPath,
  reportStatusLabel,
  reportTargetHref,
  reportTypeLabel,
  REPORT_STATUSES,
  REPORT_TARGET_TYPES,
  sortReports,
  taskTitle,
  type ReportListFilters,
  type ReportRow,
  type ReportStatus,
} from '@/lib/reports'
import { useListPage } from '@/lib/useListPage'
import { useStatusChange } from '@/lib/useStatusChange'

export function ReportsInbox() {
  const params = useSearchParams()
  const filters = useMemo(() => parseReportListFilters(params), [params])
  return <ReportsPanel filters={filters} />
}

function ReportsPanel({ filters }: { filters: ReportListFilters }) {
  const router = useRouter()
  const [cursorStack, setCursorStack] = useState<string[]>([])

  const load = useCallback(
    () =>
      listAdminReports({
        status: filters.status,
        targetType: filters.targetType,
        after: filters.after || null,
        first: filters.first,
      }),
    [filters.status, filters.targetType, filters.after, filters.first],
  )
  const { rows, setRows, nextCursor, busy, error, retry } =
    useListPage<ReportRow>(load)

  // The row stays where it is, so the next one does not move under the pointer.
  const { change, notice, closeNotice } = useStatusChange<
    ReportStatus,
    ReportRow
  >({
    save: updateAdminReportStatus,
    statusLabel: reportStatusLabel,
    rowLabel: taskTitle,
    onSaved: (saved) =>
      setRows(
        (current) =>
          current && current.map((row) => (row.id === saved.id ? saved : row)),
      ),
  })

  function go(next: Partial<ReportListFilters>, keepAfter = false) {
    const merged = { ...filters, ...next }
    if (!keepAfter && next.after === undefined) merged.after = ''
    router.push(reportsPath(merged))
  }

  const visible = rows && sortReports(rows, filters)
  const filterKey = reportFilterKey(filters)

  const columns: DataColumn<ReportRow>[] = [
    {
      key: 'target',
      header: 'About',
      sortKey: 'target',
      render: (row) => <ReportTarget row={row} />,
    },
    {
      key: 'status',
      header: 'Status',
      sortKey: 'status',
      className: 'report-status',
      render: (row) => (
        <>
          <ReportStatusPill status={row.status} />
          <ReportActions row={row} onChange={change} />
        </>
      ),
    },
    {
      key: 'type',
      header: 'Type',
      sortKey: 'type',
      render: (row) => reportTypeLabel(row.targetType),
    },
    {
      key: 'reason',
      header: 'Reason',
      sortKey: 'reason',
      className: 'report-reason',
      render: (row) => (
        <>
          {reportReasonLabel(row.reason)}
          <ReporterWords text={row.details} />
        </>
      ),
    },
    {
      key: 'reporter',
      header: 'Sent by',
      sortKey: 'reporter',
      render: (row) => {
        const href = reporterHref(row)
        return href ? (
          <Link href={href} className="inline-link">
            {reporterLabel(row)}
          </Link>
        ) : (
          reporterLabel(row)
        )
      },
    },
    {
      key: 'created',
      header: 'Sent',
      sortKey: 'created',
      render: (row) => formatWhen(row.createdAt),
    },
  ]

  return (
    <section className="stack">
      <div className="page-intro">
        <h1>Reports</h1>
        <p className="muted">
          What people reported, open ones first. Resolve a report once you have
          acted on it. Dismiss it when nothing is wrong. Neither one removes
          anything or suspends anyone.
        </p>
      </div>

      <FilterToolbar
        value={filterKey}
        read={(data) => {
          const next = reportFiltersFromForm(data, filters)
          return { value: reportFilterKey(next), path: reportsPath(next) }
        }}
        onClear={
          filterKey === reportsPath() ? undefined : () => showFilters(reportsPath())
        }
      >
        <label className="field">
          Status
          <select className="input" name="status" defaultValue={filters.status}>
            <option value="ALL">Any</option>
            {REPORT_STATUSES.map((status) => (
              <option key={status} value={status}>
                {reportStatusLabel(status)}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Type
          <select
            className="input"
            name="targetType"
            defaultValue={filters.targetType}
          >
            <option value="ALL">Any</option>
            {REPORT_TARGET_TYPES.map((type) => (
              <option key={type} value={type}>
                {reportTypeLabel(type)}
              </option>
            ))}
          </select>
        </label>
      </FilterToolbar>

      <DataTable
        rows={visible}
        columns={columns}
        rowKey={(row) => row.id}
        sort={filters.sort}
        dir={filters.dir}
        onSort={(key) => go(nextSort(filters.sort, filters.dir, key), true)}
        loading={busy}
        error={error}
        onRetry={retry}
        empty={
          filters.status === 'OPEN' && filters.targetType === 'ALL'
            ? 'No open reports.'
            : 'No reports for this filter.'
        }
        renderCard={(row) => <ReportCard row={row} onChange={change} />}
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

      <UndoNotice notice={notice} onClose={closeNotice} />
    </section>
  )
}

type ChangeReport = (row: ReportRow, next: ReportStatus) => Promise<boolean>

function ReportStatusPill({ status }: { status: ReportStatus }) {
  return (
    <span className={status === 'OPEN' ? 'pill pill-warn' : 'pill'}>
      {reportStatusLabel(status)}
    </span>
  )
}

/** Resolve and Dismiss, or Reopen once a person has decided. */
function ReportActions({
  row,
  onChange,
}: {
  row: ReportRow
  onChange: ChangeReport
}) {
  const [saving, setSaving] = useState(false)
  const group = useRef<HTMLDivElement>(null)
  const refocus = useRef(false)
  const settled = isReportSettled(row.status)

  // A saved change swaps the buttons. Someone on the keyboard stays in the row.
  useEffect(() => {
    if (!refocus.current) return
    refocus.current = false
    group.current?.querySelector('button')?.focus()
  }, [row.status])

  async function set(event: MouseEvent<HTMLButtonElement>, next: ReportStatus) {
    // The second click of a double click lands on the button that comes next.
    if (saving || event.detail > 1) return
    refocus.current = event.detail === 0
    setSaving(true)
    const saved = await onChange(row, next)
    if (!saved) refocus.current = false
    setSaving(false)
  }

  function button(label: string, next: ReportStatus) {
    return (
      <button
        type="button"
        className="btn btn-small"
        aria-disabled={saving}
        aria-label={`${label}: ${taskTitle(row)}`}
        onClick={(event) => void set(event, next)}
      >
        {label}
      </button>
    )
  }

  return (
    <div ref={group} className="report-actions">
      {settled ? (
        button('Reopen', 'OPEN')
      ) : (
        <>
          {button('Resolve', 'ACTIONED')}
          {button('Dismiss', 'DISMISSED')}
        </>
      )}
    </div>
  )
}

/** Admin page for tasks/users; public Slashie page (targetUrl) for workers and reviews; plain text for messages. */
function ReportTarget({ row }: { row: ReportRow }) {
  const href = reportTargetHref(row)
  if (href) {
    return (
      <Link href={href} className="table-link">
        {taskTitle(row)}
      </Link>
    )
  }
  if (row.targetUrl) {
    return (
      <a href={row.targetUrl} className="table-link" target="_blank" rel="noreferrer">
        {taskTitle(row)}
      </a>
    )
  }
  return <strong>{taskTitle(row)}</strong>
}

/** A report up to this long shows in full; a longer one (up to 2,000) opens in place. */
const REPORTER_WORDS_PREVIEW_CHARS = 240

/** What the reporter wrote, as plain text, on desktop and phone (FE-674). */
function ReporterWords({ text }: { text?: string | null }) {
  const [open, setOpen] = useState(false)
  const words = text?.trim()
  if (!words) return null
  const preview = feedbackPreview(words, REPORTER_WORDS_PREVIEW_CHARS)
  return (
    <div className="report-words">
      <p>{open ? words : preview}</p>
      {preview === words ? null : (
        <button
          type="button"
          className="inline-link"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {open ? 'Show less' : 'Show all'}
        </button>
      )}
    </div>
  )
}

function ReportCard({
  row,
  onChange,
}: {
  row: ReportRow
  onChange: ChangeReport
}) {
  return (
    <>
      <div className="card-top">
        <ReportTarget row={row} />
        <ReportStatusPill status={row.status} />
      </div>
      <p className="meta">
        {reportReasonLabel(row.reason)} · {reportTypeLabel(row.targetType)} ·{' '}
        {reporterLabel(row)} · {formatWhen(row.createdAt)}
      </p>
      <ReporterWords text={row.details} />
      <ReportActions row={row} onChange={onChange} />
    </>
  )
}
