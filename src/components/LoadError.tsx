import { TriangleAlert } from 'lucide-react'
import type { ReactNode } from 'react'

/** What could not be loaded, with a way to ask again. */
export function LoadError({
  children,
  busy = false,
  onRetry,
}: {
  children: ReactNode
  /** It is being asked again. */
  busy?: boolean
  onRetry?: () => void
}) {
  return (
    <div className="banner banner-error load-error" role="alert">
      <TriangleAlert size={18} aria-hidden />
      <p>{children}</p>
      {onRetry ? (
        <button
          type="button"
          className="btn"
          aria-disabled={busy || undefined}
          onClick={() => {
            if (!busy) onRetry()
          }}
        >
          {busy ? 'Trying again…' : 'Try again'}
        </button>
      ) : null}
    </div>
  )
}
