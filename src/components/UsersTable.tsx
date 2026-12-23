'use client'

import { Users } from 'lucide-react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useMemo } from 'react'

import { DataTable, type DataColumn } from '@/components/DataTable'
import { FilterToolbar } from '@/components/FilterToolbar'
import { Header } from '@/components/Header'
import { InboxTabs } from '@/components/InboxTabs'
import { Segmented } from '@/components/Segmented'
import { StateWord } from '@/components/StateWord'
import { TablePager } from '@/components/TablePager'
import { AdminUsers } from '@/graphql/operations'
import { apolloClient } from '@/lib/apollo'
import { countWords, displayName, shortDay } from '@/lib/dossier'
import type { Filter } from '@/lib/filterFields'
import { showFilters } from '@/lib/filterForm'
import { initials } from '@/lib/initials'
import { listPages, toListTop } from '@/lib/listPages'
import {
  orderLabel,
  orderWords,
  sortInUse,
  sortToKeep,
  triStateToParam,
  type TriState,
} from '@/lib/listParams'
import { rightToWorkInList, waitingCheckWords } from '@/lib/rightToWork'
import { useListPage } from '@/lib/useListPage'
import { useListPlace } from '@/lib/useListPlace'
import { isWorkerUser } from '@/lib/userInput'
import {
  accountState,
  parseUserListFilters,
  sortUsers,
  toUserListQueryVariables,
  userFilterKey,
  userFiltersFromForm,
  userFiltersOn,
  userListPath,
  userOrders,
  usersEmptyMessage,
  usersIntro,
  usersOwnOrder,
  type UserListFilters,
} from '@/lib/userList'
import { useWaiting } from '@/lib/waitingCounts'
import type { AdminUsersQuery } from '@codegen/schema'

type UserHit = AdminUsersQuery['adminUsers']['items'][number]

const USERS_PATH = userListPath()

const ROLES: { value: TriState; label: string }[] = [
  { value: 'all', label: 'Everyone' },
  { value: 'yes', label: 'Workers' },
  { value: 'no', label: 'Not workers' },
]

export function UsersTable() {
  const params = useSearchParams()
  const filters = useMemo(() => parseUserListFilters(params), [params])
  const { counts } = useWaiting()
  // Those who wait for a check are work for the Inbox, and all of them workers.
  const isInbox = filters.rtw === 'waiting'

  const { rows, nextCursor, busy, isOld, error, retry } = useListPage<UserHit>(
    userListPath({ ...filters, sort: '' }),
    async () => {
      const result = await apolloClient.query<AdminUsersQuery>({
        query: AdminUsers,
        variables: toUserListQueryVariables(filters),
        fetchPolicy: 'network-only',
      })
      return {
        items: result.data?.adminUsers.items ?? [],
        nextCursor: result.data?.adminUsers.nextCursor,
      }
    },
  )
  const place = useListPlace(USERS_PATH, userListPath(filters), rows !== null)

  /** A change starts at the first page again, unless it says which page. */
  function show(next: Partial<UserListFilters>) {
    showFilters(userListPath({ ...filters, after: '', ...next }))
  }

  const pages = listPages({
    list: userListPath({ ...filters, after: '', sort: '' }),
    after: filters.after,
    nextCursor,
    show: (after) => {
      show({ after })
      toListTop()
    },
  })

  const visible = useMemo(() => rows && sortUsers(rows, filters), [rows, filters])
  const filterKey = userFilterKey(filters)
  const isFiltered = filterKey !== USERS_PATH
  const shown = visible?.length ?? 0
  const isWhole = filters.after === '' && nextCursor === null
  const own = usersOwnOrder(filters)
  const order = sortInUse(filters, own)
  const orders = userOrders(filters)
  const columns = userColumns(isInbox, place.open)

  const role = (className: string) => (
    <Segmented
      label="Who"
      value={filters.worker}
      options={ROLES}
      onChange={(worker) => show({ worker })}
      className={className}
    />
  )

  return (
    <section className="stack">
      <Header
        title={isInbox ? 'Inbox' : 'People'}
        hasSearch
        actions={isInbox ? null : role('not-on-phone')}
      >
        {isInbox ? (
          <>
            <InboxTabs open="checks" />
            <p>{usersIntro(filters)}</p>
          </>
        ) : null}
      </Header>

      <FilterToolbar
        label="People"
        value={filterKey}
        read={(data) => {
          const next = userFiltersFromForm(data, filters)
          return { value: userFilterKey(next), path: userListPath(next) }
        }}
        search={{ name: 'q', value: filters.q, label: 'Name, email or user id' }}
        filters={userFilters(filters, counts?.checks)}
        result={
          rows && !isOld && isWhole
            ? `Show ${countWords(shown, 'person', 'people')}`
            : 'Show the people'
        }
      >
        {isInbox ? null : role('on-phone is-full')}
      </FilterToolbar>

      <DataTable
        name="people"
        label={isInbox ? 'Right to work checks' : 'People'}
        rows={visible}
        columns={columns}
        rowKey={(user) => user.id}
        order={order}
        orders={orders}
        onOrder={(next) =>
          show({ ...sortToKeep(next, own), after: filters.after })
        }
        count={
          isWhole
            ? countWords(shown, 'person', 'people')
            : `${countWords(shown, 'person', 'people')} on this page`
        }
        loading={busy}
        isOld={isOld}
        error={error}
        onRetry={retry}
        empty={{
          icon: Users,
          words: usersEmptyMessage(filters),
          action: isFiltered ? (
            <button
              type="button"
              className="btn"
              onClick={() => {
                const { first, sort, dir } = filters
                showFilters(userListPath({ first, sort, dir }))
              }}
            >
              Clear the filters
            </button>
          ) : null,
        }}
        openedKey={place.openedId}
        footer={
          shown > 0 || filters.after ? (
            <TablePager
              shown={shown}
              words={
                busy
                  ? 'loading…'
                  : orderWords(
                      orderLabel(orders, order, columns),
                      sortToKeep(order, own).sort === '',
                    )
              }
              pageSize={filters.first}
              onPageSize={(first) => show({ first })}
              waiting={isOld}
              {...pages}
            />
          ) : null
        }
      />
    </section>
  )
}

function userFilters(
  filters: UserListFilters,
  checksWaiting: number | undefined,
): Filter[] {
  const on = userFiltersOn(filters)
  return [
    {
      name: 'Waiting for a check',
      on: on.waiting,
      count: checksWaiting,
      fields: [
        {
          kind: 'switch',
          name: 'rtw',
          label: 'Waiting for a check',
          value: filters.rtw === 'waiting' ? 'waiting' : '',
          whenOn: 'waiting',
          wide: true,
        },
      ],
    },
    {
      name: 'Account',
      on: on.account,
      fields: [
        {
          kind: 'choice',
          name: 'disabled',
          label: 'Account',
          value: triStateToParam(filters.disabled) ?? '',
          options: [
            { value: '0', label: 'Active' },
            { value: '1', label: 'Disabled' },
          ],
          wide: true,
        },
      ],
    },
    {
      name: 'Joined',
      on: on.joined,
      fields: [
        {
          kind: 'date',
          name: 'from',
          label: 'Joined from',
          short: 'From',
          value: filters.from,
        },
        {
          kind: 'date',
          name: 'to',
          label: 'Joined to',
          short: 'To',
          value: filters.to,
        },
      ],
    },
  ]
}

function userColumns(
  /** Each of them waits for a check: which kind, and how long. */
  isInbox: boolean,
  onOpen: (id: string) => void,
): DataColumn<UserHit>[] {
  return [
    {
      key: 'name',
      header: 'Name',
      sortKey: 'name',
      render: (user) => (
        <>
          <span className="avatar" aria-hidden>
            {initials(displayName(user))}
          </span>
          <span className="row-names">
            <Link
              href={`${USERS_PATH}/${user.id}`}
              className="row-name"
              onClick={() => onOpen(user.id)}
            >
              {displayName(user)}
            </Link>
            <span className="row-more">{user.email}</span>
          </span>
        </>
      ),
    },
    {
      key: 'email',
      header: 'Email',
      sortKey: 'email',
      render: (user) => user.email,
    },
    {
      key: 'role',
      header: 'Role',
      sortKey: 'role',
      render: (user) => (
        <>
          {isWorkerUser(user) ? 'Worker' : 'Not a worker'}
          <span className="in-rows"> · joined {shortDay(user.createdAt)}</span>
        </>
      ),
    },
    {
      key: 'check',
      header: 'Right to work',
      sortKey: 'rtw',
      render: (user) => <RightToWork user={user} isInbox={isInbox} />,
    },
    {
      key: 'joined',
      header: 'Joined',
      sortKey: 'created',
      firstDir: 'desc',
      render: (user) => shortDay(user.createdAt),
    },
    {
      key: 'account',
      header: 'Account',
      sortKey: 'status',
      render: (user) => {
        const { words, tone } = accountState(user)
        return <StateWord tone={tone}>{words}</StateWord>
      },
    },
  ]
}

function RightToWork({ user, isInbox }: { user: UserHit; isInbox: boolean }) {
  // The heading says what is empty here.
  if (!isWorkerUser(user)) {
    return <span className="visually-hidden">Not a worker</span>
  }
  const check = user.worker?.verification?.rightToWork
  const waiting = isInbox ? waitingCheckWords(check) : null
  if (waiting) return <StateWord tone="warn">{waiting}</StateWord>
  const { words, alone, tone } = rightToWorkInList(check)
  return (
    <StateWord tone={tone}>
      {words === alone ? (
        words
      ) : (
        <>
          <span className="in-table">{words}</span>
          <span className="in-rows">{alone}</span>
        </>
      )}
    </StateWord>
  )
}
