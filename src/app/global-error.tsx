'use client'

import { FONT_NAMES } from '@/app/fonts'
import { BrandLogo } from '@/components/BrandLogo'
import { ErrorWords } from '@/components/ErrorWords'
import { ADMIN_HOME } from '@/lib/nav'

import './globals.css'

/** When what is round every page broke, menu and all. So it brings its own page. */
export default function PanelBroke({
  error,
}: {
  error: Error & { digest?: string }
}) {
  return (
    <html lang="en" className={FONT_NAMES}>
      <body>
        <title>Something broke · Slashie Admin</title>
        <main className="auth-main">
          <div className="auth-card">
            <BrandLogo surface="light" />
            <h1>Something broke</h1>
            <p className="muted">
              The panel could not be shown. Loading it again often helps.
            </p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => window.location.reload()}
            >
              Load it again
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => window.location.assign(ADMIN_HOME)}
            >
              Go to Home
            </button>
            <ErrorWords error={error} />
          </div>
        </main>
      </body>
    </html>
  )
}
