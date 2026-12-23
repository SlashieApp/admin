import { TABLE_PAGE_SIZES } from '@/lib/listParams'

/** Under a list: what it shows, and the way to the rest of it. */
export function TablePager({
  shown,
  words,
  pageSize,
  waiting = false,
  hasNext,
  hasPrev,
  hasFirst,
  onNext,
  onPrev,
  onFirst,
  onPageSize,
}: {
  shown: number
  /** The order of what it shows, or that it loads: "newest first". */
  words?: string
  pageSize: number
  /** Another page is on its way, so it is not known yet what comes after it. */
  waiting?: boolean
  hasNext: boolean
  /** False on the first page, and when the page before is not known. */
  hasPrev: boolean
  hasFirst: boolean
  onNext: () => void
  onPrev: () => void
  onFirst: () => void
  /** None where the size is set, as with the map. */
  onPageSize?: (size: number) => void
}) {
  const button = (label: string, isThere: boolean, onPress: () => void) => (
    <button
      type="button"
      className="btn"
      disabled={!isThere}
      aria-disabled={waiting || undefined}
      onClick={waiting ? undefined : onPress}
    >
      {label}
    </button>
  )

  return (
    <div className="table-pager">
      <p className="meta">
        Showing {shown} on this page{words ? ` · ${words}` : ''}
      </p>
      <div className="table-pager-controls">
        {onPageSize ? (
          <label className="pager-size">
            <span>Page size</span>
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
        ) : null}
        {hasFirst ? button('First', true, onFirst) : null}
        {button('Previous', hasPrev, onPrev)}
        {button('Next', hasNext, onNext)}
      </div>
    </div>
  )
}
