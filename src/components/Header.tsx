'use client'

import { Menu, X } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useId, useState } from 'react'

import { AgentButton } from '@/components/ai/AgentButton'
import { BrandLogo } from '@/components/BrandLogo'
import { useAuth } from '@/lib/auth'
import { ADMIN_HOME, ADMIN_NAV, isNavActive } from '@/lib/nav'
import { badgeText, waitingPhrase, waitingTotal } from '@/lib/waiting'
import { useWaiting } from '@/lib/waitingCounts'

export function Header() {
  const { user, logout } = useAuth()
  const { counts } = useWaiting()
  const [open, setOpen] = useState(false)
  const menuId = useId()
  const waiting = waitingTotal(counts)

  useEffect(() => {
    if (!open) return
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  useEffect(() => {
    function onResize() {
      if (window.innerWidth >= 768) setOpen(false)
    }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  return (
    <header className="header">
      <div className="header-bar">
        <Link href={ADMIN_HOME} className="brand" onClick={() => setOpen(false)}>
          <BrandLogo surface="dark" />
          <span className="brand-product">Admin</span>
        </Link>
        {user ? (
          <div className="header-actions">
            <AgentButton compact />
            <button
              type="button"
              className="header-menu-btn"
              aria-expanded={open}
              aria-controls={menuId}
              aria-label={menuLabel(open, waiting)}
              onClick={() => setOpen((current) => !current)}
            >
              {open ? <X size={22} aria-hidden /> : <Menu size={22} aria-hidden />}
              {!open && waiting > 0 ? (
                <span className="nav-count header-menu-count" aria-hidden>
                  {badgeText(waiting)}
                </span>
              ) : null}
            </button>
          </div>
        ) : null}
      </div>
      {user && open ? (
        <div id={menuId} className="header-drawer">
          <NavLinks onNavigate={() => setOpen(false)} />
          <p className="header-email header-email-mobile">{user.email}</p>
          <button type="button" className="btn btn-ghost header-logout" onClick={logout}>
            Log out
          </button>
        </div>
      ) : null}
    </header>
  )
}

function menuLabel(open: boolean, waiting: number): string {
  if (open) return 'Close menu'
  return waiting > 0 ? `Open menu, ${waiting} waiting for you` : 'Open menu'
}

export function SideNav() {
  const { user, logout } = useAuth()
  return (
    <aside className="sidenav">
      <Link href={ADMIN_HOME} className="brand">
        <BrandLogo surface="dark" />
        <span className="brand-product">Admin</span>
      </Link>
      <NavLinks />
      {user ? (
        <div className="sidenav-footer">
          <AgentButton />
          <span className="header-email" title={user.email}>
            {user.email}
          </span>
          <button type="button" className="btn btn-ghost header-logout" onClick={logout}>
            Log out
          </button>
        </div>
      ) : null}
    </aside>
  )
}

/** The menu. The pages and their order are in `lib/nav`. */
function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname()
  const { counts } = useWaiting()
  return (
    <nav className="header-nav is-stacked" aria-label="Admin sections">
      {ADMIN_NAV.map((item) => {
        const active = isNavActive(item.href, pathname)
        const waiting = item.waiting && counts ? counts[item.waiting] : 0
        return (
          <Link
            key={item.href}
            href={item.href}
            className={active ? 'tab is-active' : 'tab'}
            aria-current={active ? 'page' : undefined}
            onClick={onNavigate}
          >
            {item.label}
            {item.waiting && waiting > 0 ? (
              <>
                <span className="nav-count" aria-hidden>
                  {badgeText(waiting)}
                </span>
                <span className="visually-hidden">
                  , {waitingPhrase(item.waiting, waiting)}
                </span>
              </>
            ) : null}
          </Link>
        )
      })}
    </nav>
  )
}
