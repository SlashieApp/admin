import { MapPinOff } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'

import { Header } from '@/components/Header'
import { ADMIN_HOME } from '@/lib/nav'

export const metadata: Metadata = { title: 'Page not found' }

/** For an address that no page has. */
export default function NotFound() {
  return (
    <section className="stack">
      <Header title="Page not found" />
      <div className="card list-empty">
        <MapPinOff size={24} aria-hidden />
        <p>There is no page at this address. Part of it may be missing.</p>
        <Link href={ADMIN_HOME} className="btn btn-primary">
          Go to Home
        </Link>
      </div>
    </section>
  )
}
