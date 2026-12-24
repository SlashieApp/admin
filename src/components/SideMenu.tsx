'use client'

import {
  Ellipsis,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Sparkles,
} from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useRef, useState, type SyntheticEvent } from 'react'

import { AgentButton } from '@/components/ai/AgentButton'
import { BrandLogo, BrandMark } from '@/components/BrandLogo'
import { Layer } from '@/components/Layer'
import { UpdateButton, UpdateDot } from '@/components/NewVersion'
import { SearchButton } from '@/components/QuickSearch'
import { useAgent } from '@/lib/ai/agent'
import { AGENT_PATH } from '@/lib/ai/context'
import { useAuth } from '@/lib/auth'
import { initials } from '@/lib/initials'
import {
  ADMIN_HOME,
  DAILY_NAV,
  isOpenItem,
  MORE_NAV,
  waitingFor,
  type NavItem,
} from '@/lib/nav'
import { badgeText } from '@/lib/waiting'
import { useWaiting } from '@/lib/waitingCounts'

/** Which page is open, for a menu entry: the page itself, or one that belongs to it. */
function current(item: NavItem, pathname: string): 'page' | 'true' | undefined {
  if (pathname === item.href) return 'page'
  return isOpenItem(item, pathname) ? 'true' : undefined
}

/** How many wait, as a number to see and as words to hear. */
function Waiting({ item, className }: { item: NavItem; className: string }) {
  const { counts } = useWaiting()
  const waiting = waitingFor(item, counts)
  if (waiting === 0) return null
  return (
    <>
      <span className={className} aria-hidden>
        {badgeText(waiting)}
      </span>
      <span className="visually-hidden">, {waiting} waiting</span>
    </>
  )
}

/** The logo alone, before it is known who is there. */
export function BareMenu() {
  return (
    <aside className="menu">
      <Brand />
    </aside>
  )
}

function Brand() {
  return (
    <Link href={ADMIN_HOME} className="menu-brand" aria-label="Slashie Admin, Home">
      <BrandMark />
      <BrandLogo surface="dark" />
      <span className="menu-tag">Admin</span>
    </Link>
  )
}

/**
 * The menu down the side: icons with their words where there is room, or icons.
 * It asks its own width which of the two it is (`.menu` in globals.css).
 */
export function SideMenu({
  inert,
  folded,
  onFold,
  onUpdate,
}: {
  inert: boolean
  folded: boolean
  onFold: () => void
  /** There while a newer version of the panel is out. */
  onUpdate?: () => void
}) {
  const [tip, setTip] = useState<{ text: string; top: number } | null>(null)

  // An icon alone says nothing, so its name shows beside it.
  function showTip({ target }: SyntheticEvent) {
    const row = target instanceof Element ? target.closest('.menu-row') : null
    const label = row?.querySelector<HTMLElement>('.menu-label')
    const isHidden = label && label.offsetWidth <= 1
    if (!row || !isHidden) return setTip(null)
    const { top, height } = row.getBoundingClientRect()
    setTip({ text: label.textContent ?? '', top: top + height / 2 })
  }

  return (
    <>
      <aside
        className="menu"
        inert={inert}
        onPointerOver={showTip}
        onPointerLeave={() => setTip(null)}
        onFocus={(event) => {
          if (event.target.matches(':focus-visible')) showTip(event)
        }}
        onBlur={() => setTip(null)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') setTip(null)
        }}
      >
        <Brand />
        <SearchButton />
        <nav className="menu-group" aria-label="Main">
          {DAILY_NAV.map((item) => (
            <MenuLink key={item.href} item={item} />
          ))}
        </nav>
        <nav className="menu-group menu-second" aria-label="More">
          {MORE_NAV.map((item) => (
            <MenuLink key={item.href} item={item} />
          ))}
        </nav>
        <div className="menu-foot">
          {onUpdate ? <UpdateButton onPress={onUpdate} /> : null}
          <AgentButton />
          <MoreButton onUpdate={onUpdate} />
          <button type="button" className="menu-row menu-fold" onClick={onFold}>
            {folded ? (
              <PanelLeftOpen size={18} aria-hidden />
            ) : (
              <PanelLeftClose size={18} aria-hidden />
            )}
            <span className="menu-label">
              {folded ? 'Open the menu' : 'Fold the menu'}
            </span>
          </button>
          <AccountButton />
        </div>
      </aside>
      {tip ? (
        <div className="menu-tip" style={{ top: tip.top }} aria-hidden>
          {tip.text}
        </div>
      ) : null}
    </>
  )
}

function MenuLink({ item }: { item: NavItem }) {
  const pathname = usePathname()
  return (
    <Link
      href={item.href}
      className="menu-row"
      aria-current={current(item, pathname)}
    >
      <item.icon size={18} aria-hidden />
      <span className="menu-label">{item.label}</span>
      <Waiting item={item} className="menu-count" />
    </Link>
  )
}

function AccountButton() {
  const { user } = useAuth()
  const button = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  if (!user) return null
  return (
    <>
      <button
        ref={button}
        type="button"
        className="menu-row menu-me"
        aria-label={`Your account, ${user.email}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        <span className="avatar" aria-hidden>
          {initials(user.name || user.email)}
        </span>
        <span className="menu-label">{user.email}</span>
      </button>
      <Layer
        open={open}
        onClose={() => setOpen(false)}
        kind="menu"
        label="Your account"
        from={button}
      >
        <Account />
      </Layer>
    </>
  )
}

/** Where the menu has no room for its second group: under a finger, or on a short screen. */
function MoreButton({ onUpdate }: { onUpdate?: () => void }) {
  const pathname = usePathname()
  const button = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        ref={button}
        type="button"
        className="menu-row menu-more"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-current={
          MORE_NAV.some((item) => isOpenItem(item, pathname)) ? 'true' : undefined
        }
        onClick={() => setOpen(true)}
      >
        <Ellipsis size={18} aria-hidden />
        <span className="menu-label">More</span>
        {onUpdate ? <UpdateDot /> : null}
      </button>
      <Layer
        open={open}
        onClose={() => setOpen(false)}
        kind="menu"
        label="More pages and your account"
        from={button}
      >
        <UpdateInMore onUpdate={onUpdate} onClose={() => setOpen(false)} />
        <MorePages />
        <Account />
      </Layer>
    </>
  )
}

/** On a phone: the pages for every day under the thumb, and the rest behind More. */
export function BottomBar({
  inert,
  onUpdate,
}: {
  inert: boolean
  onUpdate?: () => void
}) {
  const pathname = usePathname()
  const session = useAgent()
  const [open, setOpen] = useState(false)
  const inMore =
    MORE_NAV.some((item) => isOpenItem(item, pathname)) ||
    pathname === AGENT_PATH

  return (
    <nav className="bar" aria-label="Main" inert={inert}>
      {DAILY_NAV.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          className="bar-item"
          aria-current={current(item, pathname)}
        >
          <item.icon size={22} aria-hidden />
          <span className="bar-label">{item.label}</span>
          <Waiting item={item} className="bar-count" />
        </Link>
      ))}
      <button
        type="button"
        className="bar-item"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-current={inMore ? 'true' : undefined}
        onClick={() => setOpen(true)}
      >
        <Ellipsis size={22} aria-hidden />
        <span className="bar-label">More</span>
        {onUpdate ? <UpdateDot /> : null}
      </button>
      <Layer
        open={open}
        onClose={() => setOpen(false)}
        kind="menu"
        label="More pages and your account"
      >
        <UpdateInMore onUpdate={onUpdate} onClose={() => setOpen(false)} />
        <MorePages />
        <button
          type="button"
          className="layer-row"
          onClick={() => {
            setOpen(false)
            session.open()
          }}
        >
          <Sparkles size={18} aria-hidden />
          Ask AI
        </button>
        <Account />
      </Layer>
    </nav>
  )
}

function UpdateInMore({
  onUpdate,
  onClose,
}: {
  onUpdate?: () => void
  onClose: () => void
}) {
  if (!onUpdate) return null
  return (
    <UpdateButton
      layer
      onPress={() => {
        onClose()
        onUpdate()
      }}
    />
  )
}

function MorePages() {
  const pathname = usePathname()
  return MORE_NAV.map((item) => (
    <Link
      key={item.href}
      href={item.href}
      className="layer-row"
      aria-current={current(item, pathname)}
    >
      <item.icon size={18} aria-hidden />
      {item.label}
    </Link>
  ))
}

function Account() {
  const { user, logout } = useAuth()
  if (!user) return null
  return (
    <div className="layer-group">
      <p className="layer-me">
        <span className="avatar" aria-hidden>
          {initials(user.name || user.email)}
        </span>
        <span>{user.email}</span>
      </p>
      <button type="button" className="layer-row" onClick={logout}>
        <LogOut size={18} aria-hidden />
        Log out
      </button>
    </div>
  )
}
