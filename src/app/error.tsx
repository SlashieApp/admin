'use client'

import { useRouter } from 'next/navigation'

import { ErrorWords } from '@/components/ErrorWords'
import { Header } from '@/components/Header'
import { LoadError } from '@/components/LoadError'
import { useServerTransition } from '@/lib/useServerTransition'

/** In place of a page that broke. The menu, and a chat with Ask AI, are still there. */
export default function PageBroke({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  const router = useRouter()
  const [isWaiting, start] = useServerTransition()

  return (
    <section className="stack">
      <Header title="This page broke" />
      <LoadError
        busy={isWaiting}
        onRetry={() =>
          start(() => {
            // What the server drew of it may be what broke, so that comes anew too.
            router.refresh()
            reset()
          })
        }
      >
        Something went wrong while it was shown. What you were typing here may be
        lost.
      </LoadError>
      <p className="meta">
        If that does not help,{' '}
        <button
          type="button"
          className="link-button inline-link"
          onClick={() => window.location.reload()}
        >
          load the whole panel again
        </button>
        . Ask AI then starts a new chat.
      </p>
      <ErrorWords error={error} />
    </section>
  )
}
