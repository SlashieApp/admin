'use client'

import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useMemo, useState } from 'react'

import { DataTable, type DataColumn } from '@/components/DataTable'
import { FilterToolbar } from '@/components/FilterToolbar'
import { TablePager } from '@/components/TablePager'
import { AdminUsers } from '@/graphql/operations'
import { apolloClient } from '@/lib/apollo'
import { displayName, formatWhen } from '@/lib/dossier'
import { graphqlErrorMessage } from '@/lib/graphqlErrors'
import { nextSort } from '@/lib/listParams'
import { isWorkerUser } from '@/lib/userInput'
import {
  parseUserListFilters,
  sortUsers,
  toUserListQueryVariables,
  userFiltersFromForm,
  userListPath,
  usersEmptyMessage,
  usersIntro,
  waitingCheckLabel,
  type UserListFilters,
  type UserListRow,
} from '@/lib/userList'
import type { AdminUsersQuery } from '@codegen/schema'

type UserHit = AdminUsersQuery['adminUsers']['items'][number]

export function UsersTable() {
  const params = useSearchParams()
  const router = useRouter()
  const filters = useMemo(() => parseUserListFilters(params), [params])
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [rows, setRows] = useState<UserHit[]>([])
  const [nextCursor, setNextCursor] = useState<string | null>(null)
  const [cursorStack, setCursorStack] = useState<string[]>([])

  useEffect(() => {
    let cancelled = false
    async function load() {
      setBusy(true)
      setError(null)
      try {
        const result = await apolloClient.query<AdminUsersQuery>({
          query: AdminUsers,
          variables: toUserListQueryVariables(filters),
          fetchPolicy: 'network-only',
        })
        if (cancelled) return
        setRows(result.data?.adminUsers.items ?? [])
        setNextCursor(result.data?.adminUsers.nextCursor ?? null)
      } catch (err) {
        if (!cancelled) setError(graphqlErrorMessage(err))
      } finally {
        if (!cancelled) setBusy(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [filters])

  function go(next: Partial<UserListFilters>, keepAfter = false) {
    const merged = { ...filters, ...next }
    if (!keepAfter && next.after === undefined) merged.after = ''
    router.push(userListPath(merged))
  }

  const visible = sortUsers(rows, filters)

  /** Only in the waiting list: which kind of check each worker waits for. */
  const waitingCheckColumn: DataColumn<UserHit> = {
    key: 'check',
    header: 'Check waiting',
    render: (user) => <WaitingCheck user={user} />,
  }

  const columns: DataColumn<UserHit>[] = [
    {
      key: 'name',
      header: 'Name',
      sortKey: 'name',
      render: (user) => (
        <Link href={`/users/${user.id}`} className="table-link">
          {displayName(user)}
        </Link>
      ),
    },
    {
      key: 'email',
      header: 'Email',
      sortKey: 'email',
      render: (user) => user.email,
    },
    ...(filters.rtw === 'waiting' ? [waitingCheckColumn] : []),
    {
      key: 'role',
      header: 'Role',
      sortKey: 'role',
      render: (user) =>
        isWorkerUser(user) ? (
          <span className="pill pill-ok">worker</span>
        ) : (
          <span className="pill">not a worker</span>
        ),
    },
    {
      key: 'status',
      header: 'Status',
      sortKey: 'status',
      render: (user) =>
        user.disabled ? (
          <span className="pill pill-warn">disabled</span>
        ) : (
          <span className="pill pill-ok">active</span>
        ),
    },
    {
      key: 'created',
      header: 'Created',
      sortKey: 'created',
      render: (user) => formatWhen(user.createdAt),
    },
  ]

  return (
    <section className="stack">
      <div className="page-intro">
        <h1>Users</h1>
        <p className="muted">{usersIntro(filters)}</p>
      </div>

      <FilterToolbar
        key={userListPath({ ...filters, sort: '', dir: 'desc' })}
        busy={busy}
        onSubmit={(event) => {
          event.preventDefault()
          setCursorStack([])
          go(userFiltersFromForm(new FormData(event.currentTarget), filters))
        }}
        onClear={() => {
          setCursorStack([])
          router.push('/users')
        }}
      >
        <label className="field field-wide">
          Search
          <input
            className="input search-input"
            name="q"
            defaultValue={filters.q}
            placeholder="Email, name, or user id"
            type="search"
            autoComplete="off"
            spellCheck={false}
          />
        </label>
        <label className="field">
          Account
          <select className="input" name="disabled" defaultValue={filters.disabled}>
            <option value="all">Active + disabled</option>
            <option value="no">Active</option>
            <option value="yes">Disabled</option>
          </select>
        </label>
        <label className="field">
          Worker
          <select className="input" name="worker" defaultValue={filters.worker}>
            <option value="all">Any</option>
            <option value="yes">Workers</option>
            <option value="no">Not workers</option>
          </select>
        </label>
        <label className="field">
          Right to work
          <select className="input" name="rtw" defaultValue={filters.rtw}>
            <option value="all">Any</option>
            <option value="waiting">Waiting for a check</option>
          </select>
        </label>
        <label className="field">
          Created from
          <input
            className="input"
            name="from"
            type="date"
            defaultValue={filters.from}
          />
        </label>
        <label className="field">
          Created to
          <input
            className="input"
            name="to"
            type="date"
            defaultValue={filters.to}
          />
        </label>
      </FilterToolbar>

      {error ? <p className="banner banner-error">{error}</p> : null}

      <DataTable
        rows={visible}
        columns={columns}
        rowKey={(user) => user.id}
        sort={filters.sort}
        dir={filters.dir}
        onSort={(key) => go(nextSort(filters.sort, filters.dir, key), true)}
        loading={busy}
        empty={usersEmptyMessage(filters)}
        renderCard={(user) => (
          <UserCard user={user} waiting={filters.rtw === 'waiting'} />
        )}
        footer={
          <TablePager
            shown={visible.length}
            fetched={rows.length}
            pageSize={filters.first}
            hasNext={Boolean(nextCursor)}
            hasPrev={Boolean(filters.after)}
            onPageSize={(first) => {
              setCursorStack([])
              go({ first })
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
              go({})
            }}
          />
        }
      />
    </section>
  )
}

function UserCard({ user, waiting }: { user: UserListRow; waiting: boolean }) {
  return (
    <>
      <div className="card-top">
        <Link href={`/users/${user.id}`} className="table-link">
          {displayName(user)}
        </Link>
        {user.disabled ? (
          <span className="pill pill-warn">disabled</span>
        ) : (
          <span className="pill pill-ok">active</span>
        )}
      </div>
      <p className="meta">
        {user.email}
        {isWorkerUser(user) ? ' · worker' : ''}
      </p>
      {waiting ? (
        <p>
          <WaitingCheck user={user} />
        </p>
      ) : null}
    </>
  )
}

function WaitingCheck({ user }: { user: UserListRow }) {
  const label = waitingCheckLabel(user)
  return label ? <span className="pill pill-warn">{label}</span> : <>—</>
}
