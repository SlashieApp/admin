'use client'

import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useCallback, useMemo } from 'react'

import { AccountPills } from '@/components/AccountPills'
import { DataTable, type DataColumn } from '@/components/DataTable'
import { FilterToolbar } from '@/components/FilterToolbar'
import { Header } from '@/components/Header'
import { InboxTabs } from '@/components/InboxTabs'
import { TablePager } from '@/components/TablePager'
import { AdminUsers } from '@/graphql/operations'
import { apolloClient } from '@/lib/apollo'
import { displayName, formatWhen } from '@/lib/dossier'
import { showFilters } from '@/lib/filterForm'
import { listPages } from '@/lib/listPages'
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
  // Those who wait for a check are work for the Inbox.
  const isInbox = filters.rtw === 'waiting'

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

  /** A change starts at the first page again, unless it says which page. */
  function go(next: Partial<UserListFilters>) {
    router.push(userListPath({ ...filters, after: '', ...next }))
  }

  const pages = listPages({
    list: userListPath({ ...filters, after: '', sort: '' }),
    after: filters.after,
    nextCursor,
    show: (after) => go({ after }),
  })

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
      render: (user) => <AccountPills user={user} />,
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
      <Header title={isInbox ? 'Inbox' : 'People'}>
        {isInbox ? <InboxTabs open="checks" /> : null}
        <p>{usersIntro(filters)}</p>
      </Header>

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
        onSort={(key) => go({ ...nextSort(filters.sort, filters.dir, key), after: filters.after })}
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
            onPageSize={(first) => go({ first })}
            {...pages}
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
        <AccountPills user={user} />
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
