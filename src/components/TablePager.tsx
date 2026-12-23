import { TABLE_PAGE_SIZES } from '@/lib/listParams'

export function TablePager({
  shown,
  fetched,
  pageSize,
  hasNext,
  hasPrev,
  hasFirst,
  onNext,
  onPrev,
  onFirst,
  onPageSize,
}: {
  shown: number
  fetched: number
  pageSize: number
  hasNext: boolean
  /** False on the first page, and when the page before is not known. */
  hasPrev: boolean
  hasFirst: boolean
  onNext: () => void
  onPrev: () => void
  onFirst: () => void
  onPageSize: (size: number) => void
}) {
  return (
    <div className="table-pager">
      <p className="meta table-pager-count">
        Showing {shown}
        {fetched !== shown ? ` of ${fetched} on this page` : ''}
      </p>
      <div className="table-pager-controls">
        <label className="field pager-size">
          Page size
          <select
            className="input"
            value={pageSize}
            onChange={(event) => onPageSize(Number(event.target.value))}
          >
            {TABLE_PAGE_SIZES.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </label>
        {hasFirst ? (
          <button type="button" className="btn" onClick={onFirst}>
            First
          </button>
        ) : null}
        <button
          type="button"
          className="btn"
          onClick={onPrev}
          disabled={!hasPrev}
        >
          Previous
        </button>
        <button
          type="button"
          className="btn"
          onClick={onNext}
          disabled={!hasNext}
        >
          Next
        </button>
      </div>
    </div>
  )
}
