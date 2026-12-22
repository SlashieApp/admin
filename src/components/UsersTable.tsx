'use client'

import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useCallback, useMemo, useState } from 'react'

import { DataTable, type DataColumn } from '@/components/DataTable'
import { FilterToolbar } from '@/components/FilterToolbar'
import { TablePager } from '@/components/TablePager'
import { AdminUsers } from '@/graphql/operations'
import { apolloClient } from '@/lib/apollo'
import { displayName, formatWhen } from '@/lib/dossier'
import { showFilters } from '@/lib/filterForm'
import { nextSort } from '@/lib/listParams'
import { useListPage } from '@/lib/useListPage'
import { isWorkerUser } from '@/lib/userInput'
import {
  moreUserFilters,
  parseUserListFilters,
  sortUsers,
  toUserListQueryVariables,
  userFilterKey,
  userFiltersFromForm,
  userListPath,
  usersEmptyMessage,
  usersIntro,
  waitingCheckLabel,
  type UserListFilters,
  type UserListRow,
} from '@/lib/userList'
import { useWaiting } from '@/lib/waitingCounts'
import type { AdminUsersQuery } from '@codegen/schema'

type UserHit = AdminUsersQuery['adminUsers']['items'][number]

export function UsersTable() {
  const params = useSearchParams()
  const router = useRouter()
  const filters = useMemo(() => parseUserListFilters(params), [params])
  const { counts } = useWaiting()
  const [cursorStack, setCursorStack] = useState<string[]>([])

  const load = useCallback(async () => {
    const result = await apolloClient.query<AdminUsersQuery>({
      query: AdminUsers,
      variables: toUserListQueryVariables(filters),
      fetchPolicy: 'network-only',
    })
    return {
      items: result.data?.adminUsers.items ?? [],
      nextCursor: result.data?.adminUsers.nextCursor,
    }
  }, [filters])
  const { rows, nextCursor, busy, error, retry } = useListPage<UserHit>(load)

  function go(next: Partial<UserListFilters>, keepAfter = false) {
    const merged = { ...filters, ...next }
    if (!keepAfter && next.after === undefined) merged.after = ''
    router.push(userListPath(merged))
  }

  const visible = rows && sortUsers(rows, filters)
  const filterKey = userFilterKey(filters)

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
          <span className="pill pill-ok">Worker</span>
        ) : (
          <span className="pill">Not a worker</span>
        ),
    },
    {
      key: 'status',
      header: 'Status',
      sortKey: 'status',
      render: (user) =>
        user.disabled ? (
          <span className="pill pill-warn">Disabled</span>
        ) : (
          <span className="pill pill-ok">Active</span>
        ),
    },
    {
      key: 'created',
      header: 'Joined',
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
        value={filterKey}
        read={(data) => {
          const next = userFiltersFromForm(data, filters)
          return { value: userFilterKey(next), path: userListPath(next) }
        }}
        onClear={
          filterKey === userListPath() ? undefined : () => showFilters(userListPath())
        }
        moreCount={moreUserFilters(filters)}
        more={
          <>
            <label className="field">
              Worker
              <select
                className="input"
                name="worker"
                defaultValue={filters.worker}
              >
                <option value="all">Any</option>
                <option value="yes">Workers</option>
                <option value="no">Not workers</option>
              </select>
            </label>
            <label className="field">
              Joined from
              <input
                className="input"
                name="from"
                type="date"
                defaultValue={filters.from}
              />
            </label>
            <label className="field">
              Joined to
              <input
                className="input"
                name="to"
                type="date"
                defaultValue={filters.to}
              />
            </label>
          </>
        }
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
            <option value="all">Any</option>
            <option value="no">Active</option>
            <option value="yes">Disabled</option>
          </select>
        </label>
        <label className="field">
          Right to work
          <select className="input" name="rtw" defaultValue={filters.rtw}>
            <option value="all">Any</option>
            <option value="waiting">
              {counts
                ? `Waiting for a check (${counts.checks})`
                : 'Waiting for a check'}
            </option>
          </select>
        </label>
      </FilterToolbar>

      <DataTable
        rows={visible}
        columns={columns}
        rowKey={(user) => user.id}
        sort={filters.sort}
        dir={filters.dir}
        onSort={(key) => go(nextSort(filters.sort, filters.dir, key), true)}
        loading={busy}
        error={error}
        onRetry={retry}
        empty={usersEmptyMessage(filters)}
        renderCard={(user) => (
          <UserCard user={user} waiting={filters.rtw === 'waiting'} />
        )}
        footer={
          <TablePager
            shown={visible?.length ?? 0}
            fetched={rows?.length ?? 0}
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
          <span className="pill pill-warn">Disabled</span>
        ) : (
          <span className="pill pill-ok">Active</span>
        )}
      </div>
      <p className="meta">
        {user.email}
        {isWorkerUser(user) ? ' · Worker' : ''}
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
