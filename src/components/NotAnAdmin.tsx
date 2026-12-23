'use client'

import Link from 'next/link'

import { BrandLogo } from '@/components/BrandLogo'
import { useAuth } from '@/lib/auth'

/** Signed in with Google, but not one of Slashie's admins. */
export function NotAnAdmin() {
  const { logout } = useAuth()

  return (
    <main className="auth-main">
      <div className="auth-card">
        <BrandLogo surface="light" />
        <h1>Not an admin</h1>
        <p>
          Admin is for Slashie staff. The Google account you used is not an{' '}
          <code>@slashie.app</code> one.
        </p>
        <p className="muted">
          An <code>@slashie.app</code> account also has to be added as an admin
          first. Ask whoever runs admin to add yours.
        </p>
        <Link href="/login" className="btn btn-primary" onClick={logout}>
          Use another account
        </Link>
      </div>
    </main>
  )
}
