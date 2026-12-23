'use client'

import { ClipboardList, List, Map as MapIcon } from 'lucide-react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useEffect, useMemo, useState } from 'react'

import { DataTable, type DataColumn } from '@/components/DataTable'
import { FilterToolbar } from '@/components/FilterToolbar'
import { Header } from '@/components/Header'
import { Segmented } from '@/components/Segmented'
import { StateWord } from '@/components/StateWord'
import { TablePager } from '@/components/TablePager'
import type { TaskOnMap } from '@/components/TasksMap'
import { AdminTasks, PopularTaskCategories } from '@/graphql/operations'
import { apolloClient } from '@/lib/apollo'
import { countWords, displayName, shortDay } from '@/lib/dossier'
import type { Filter } from '@/lib/filterFields'
import { showFilters } from '@/lib/filterForm'
import { taskCoordinates } from '@/lib/geo'
import { listPages, toListTop } from '@/lib/listPages'
import {
  orderLabel,
  orderWords,
  sortInUse,
  sortToKeep,
  triStateToParam,
} from '@/lib/listParams'
import { isTaskSuspended } from '@/lib/suspension'
import { budgetWords } from '@/lib/taskBudget'
import {
  mapSummary,
  parseTaskListFilters,
  sortTasks,
  TASK_BUDGET_TYPES,
  TASK_ORDERS,
  TASK_STATUSES,
  taskBudgetTypeLabel,
  taskFilterKey,
  taskFiltersFromForm,
  taskFiltersOn,
  taskJobDay,
  taskListPath,
  TASKS_OWN_ORDER,
  TASKS_PATH,
  taskState,
  taskStatusLabel,
  taskTone,
  toTaskListQueryVariables,
  type TaskListFilters,
} from '@/lib/taskList'
import { useListPage } from '@/lib/useListPage'
import { useListPlace } from '@/lib/useListPlace'
import type {
  AdminTasksQuery,
  PopularTaskCategoriesQuery,
} from '@codegen/schema'

const TasksMap = dynamic(
  () => import('@/components/TasksMap').then((mod) => mod.TasksMap),
  {
    ssr: false,
    loading: () => (
      <div className="map-box">
        <p className="map-wait">Loading the map…</p>
      </div>
    ),
  },
)

type TaskHit = AdminTasksQuery['adminTasks']['items'][number]
type View = TaskListFilters['view']

const VIEWS: { value: View; label: string; icon: typeof List }[] = [
  { value: 'list', label: 'List', icon: List },
  { value: 'map', label: 'Map', icon: MapIcon },
]

export function TasksTable() {
  const params = useSearchParams()
  const filters = useMemo(() => parseTaskListFilters(params), [params])
  const isMap = filters.view === 'map'
  const categories = useCategories()
  /** On the map. */
  const [chosenId, setChosenId] = useState<string | null>(null)
  const [pointedId, setPointedId] = useState<string | null>(null)

  const { rows, nextCursor, busy, isOld, error, retry } = useListPage<TaskHit>(
    taskListPath({ ...filters, sort: '' }),
    async () => {
      const result = await apolloClient.query<AdminTasksQuery>({
        query: AdminTasks,
        variables: toTaskListQueryVariables(filters),
        fetchPolicy: 'network-only',
      })
      return {
        items: result.data?.adminTasks.items ?? [],
        nextCursor: result.data?.adminTasks.nextCursor,
      }
    },
  )
  const place = useListPlace(TASKS_PATH, taskListPath(filters), rows !== null)

  /** A change starts at the first page again, unless it says which page. */
  function show(next: Partial<TaskListFilters>) {
    showFilters(taskListPath({ ...filters, after: '', ...next }))
  }

  const pages = listPages({
    list: taskListPath({ ...filters, after: '', sort: '' }),
    after: filters.after,
    nextCursor,
    show: (after) => {
      show({ after })
      toListTop()
    },
  })

  const visible = useMemo(() => rows && sortTasks(rows, filters), [rows, filters])
  const onMap = useMemo(() => (visible ?? []).flatMap(taskOnMap), [visible])
  const filterKey = taskFilterKey(filters)
  const isFiltered = filterKey !== TASKS_PATH
  const shown = visible?.length ?? 0
  const isWhole = filters.after === '' && nextCursor === null
  const order = sortInUse(filters, TASKS_OWN_ORDER)
  const columns = taskColumns(place.open)

  // On the map someone chooses a pin. Its row is in the list beside it.
  useEffect(() => {
    if (!chosenId) return
    document.querySelector('[data-chosen]')?.scrollIntoView({ block: 'nearest' })
  }, [chosenId])

  const other = VIEWS.find((view) => view.value !== filters.view) ?? VIEWS[0]!

  return (
    <section className={isMap ? 'stack is-map' : 'stack'}>
      <Header
        title="Tasks"
        hasSearch
        actions={
          <>
            <Segmented
              label="View"
              value={filters.view}
              options={VIEWS}
              onChange={(view) => show({ view })}
              className="not-on-phone"
            />
            <button
              type="button"
              className="round on-phone"
              aria-label={isMap ? 'Show the list' : 'Show the map'}
              onClick={() => show({ view: other.value })}
            >
              <other.icon size={18} aria-hidden />
            </button>
          </>
        }
      />

      <FilterToolbar
        label="Tasks"
        value={filterKey}
        read={(data) => {
          const next = taskFiltersFromForm(data, filters)
          return { value: taskFilterKey(next), path: taskListPath(next) }
        }}
        search={{
          name: 'q',
          value: filters.q,
          label: 'Title, description or task id',
        }}
        filters={taskFilters(filters, categories)}
        result={
          rows && !isOld && isWhole
            ? `Show ${countWords(shown, 'task')}`
            : 'Show the tasks'
        }
      />

      <div className="results">
        <DataTable
          name="tasks"
          label="Tasks"
          rows={visible}
          columns={columns}
          rowKey={(task) => task.id}
          order={order}
          orders={TASK_ORDERS}
          onOrder={(next) =>
            show({ ...sortToKeep(next, TASKS_OWN_ORDER), after: filters.after })
          }
          count={
            isWhole
              ? countWords(shown, 'task')
              : `${countWords(shown, 'task')} on this page`
          }
          loading={busy}
          isOld={isOld}
          error={error}
          onRetry={retry}
          empty={{
            icon: ClipboardList,
            words: isFiltered ? 'No tasks for this filter.' : 'No tasks yet.',
            action: isFiltered ? (
              <button
                type="button"
                className="btn"
                onClick={() => {
                  const { view, first, sort, dir } = filters
                  showFilters(taskListPath({ view, first, sort, dir }))
                }}
              >
                Clear the filters
              </button>
            ) : null,
          }}
          openedKey={place.openedId}
          chosenKey={isMap ? chosenId : null}
          onPoint={isMap ? setPointedId : undefined}
          footer={
            shown > 0 || filters.after ? (
              <TablePager
                shown={shown}
                words={
                  busy
                    ? 'loading…'
                    : orderWords(
                        orderLabel(TASK_ORDERS, order, columns),
                        sortToKeep(order, TASKS_OWN_ORDER).sort === '',
                      )
                }
                pageSize={filters.first}
                onPageSize={isMap ? undefined : (first) => show({ first })}
                waiting={isOld}
                {...pages}
              />
            ) : null
          }
        />
        {isMap ? (
          <TasksMap
            tasks={onMap}
            summary={
              rows
                ? mapSummary({
                    placed: onMap.length,
                    shown,
                    isFirst: filters.after === '',
                    hasMore: nextCursor !== null,
                  })
                : error
                  ? 'The tasks could not be loaded.'
                  : 'Loading the tasks…'
            }
            chosenId={chosenId}
            onChoose={setChosenId}
            litId={pointedId}
            onOpen={place.open}
            area={filters.bbox}
            onArea={(bbox) => show({ bbox })}
          />
        ) : null}
      </div>
    </section>
  )
}

/** Categories are open text (BE-79), so these are only the ones tasks use most. */
function useCategories(): string[] {
  const [categories, setCategories] = useState<string[]>([])
  useEffect(() => {
    let cancelled = false
    apolloClient
      .query<PopularTaskCategoriesQuery>({
        query: PopularTaskCategories,
        variables: { first: 30 },
      })
      .then((result) => {
        if (!cancelled) setCategories(result.data?.popularTaskCategories ?? [])
      })
      // Suggestions only: the filter still takes any text.
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])
  return categories
}

const YES_OR_NO = [
  { value: '1', label: 'Yes' },
  { value: '0', label: 'No' },
]

function taskFilters(
  filters: TaskListFilters,
  categories: readonly string[],
): Filter[] {
  const on = taskFiltersOn(filters)
  const { status, budgetType } = filters
  return [
    {
      name: 'Status',
      on: on.status,
      fields: [
        {
          kind: 'choice',
          name: 'status',
          label: 'Status',
          value: status === 'ALL' ? '' : status,
          options: TASK_STATUSES.map((value) => ({
            value,
            label: taskStatusLabel(value),
          })),
        },
        {
          kind: 'choice',
          name: 'suspended',
          label: 'Suspended',
          value: triStateToParam(filters.suspended) ?? '',
          options: YES_OR_NO,
        },
      ],
    },
    {
      name: 'Category',
      on: on.category,
      fields: [
        {
          kind: 'text',
          name: 'category',
          label: 'Category',
          value: filters.category,
          placeholder: 'Any',
          known: categories,
        },
      ],
    },
    {
      name: 'Budget',
      on: on.budget,
      fields: [
        {
          kind: 'choice',
          name: 'budgetType',
          label: 'Budget type',
          value: budgetType === 'ALL' ? '' : budgetType,
          options: TASK_BUDGET_TYPES.map((value) => ({
            value,
            label: taskBudgetTypeLabel(value),
          })),
        },
        {
          kind: 'money',
          name: 'budgetMin',
          label: 'Budget from £',
          short: 'From £',
          value: String(filters.budgetMin ?? ''),
        },
        {
          kind: 'money',
          name: 'budgetMax',
          label: 'Budget to £',
          short: 'To £',
          value: String(filters.budgetMax ?? ''),
        },
      ],
    },
    {
      name: 'Posted by',
      on: on.poster,
      fields: [
        {
          kind: 'text',
          name: 'poster',
          label: 'Posted by',
          value: filters.poster,
          placeholder: 'Name, email or id',
          wide: true,
        },
      ],
    },
    {
      name: 'Posted',
      on: on.posted,
      fields: [
        {
          kind: 'date',
          name: 'from',
          label: 'Posted from',
          short: 'From',
          value: filters.from,
        },
        {
          kind: 'date',
          name: 'to',
          label: 'Posted to',
          short: 'To',
          value: filters.to,
        },
      ],
    },
    // Chosen on the map itself.
    ...(filters.bbox ? [{ name: 'Map', on: on.area, fields: [] }] : []),
  ]
}

function taskColumns(onOpen: (id: string) => void): DataColumn<TaskHit>[] {
  return [
    {
      key: 'title',
      header: 'Task',
      sortKey: 'title',
      render: (task) => (
        <>
          <Link
            href={`${TASKS_PATH}/${task.id}`}
            className="row-name"
            onClick={() => onOpen(task.id)}
          >
            {task.title}
          </Link>
          <span className="row-more">{task.categories.join(', ')}</span>
        </>
      ),
    },
    {
      key: 'category',
      header: 'Category',
      sortKey: 'category',
      render: (task) => task.categories.join(', '),
    },
    {
      key: 'status',
      header: 'Status',
      sortKey: 'status',
      render: (task) => (
        <StateWord tone={taskTone(task)}>
          {isTaskSuspended(task.suspension) ? (
            <>
              <span className="in-table">{taskState(task)}</span>
              <span className="in-rows">Suspended</span>
            </>
          ) : (
            taskState(task)
          )}
        </StateWord>
      ),
    },
    {
      key: 'poster',
      header: 'Posted by',
      sortKey: 'poster',
      render: (task) => <PostedBy task={task} />,
    },
    {
      key: 'budget',
      header: 'Budget',
      sortKey: 'budget',
      firstDir: 'desc',
      render: (task) => {
        const { amount, unit } = budgetWords(task.budget)
        return (
          <>
            {amount} {unit ? <span className="unit">{unit}</span> : null}
          </>
        )
      },
    },
    {
      key: 'posted',
      header: 'Posted',
      sortKey: 'posted',
      firstDir: 'desc',
      render: (task) => shortDay(task.createdAt),
    },
    {
      key: 'date',
      header: 'Job date',
      sortKey: 'date',
      render: (task) => taskJobDay(task.datetime) || '—',
    },
    {
      key: 'views',
      header: 'Views',
      sortKey: 'views',
      firstDir: 'desc',
      render: (task) => task.views ?? '—',
    },
  ]
}

/** In a table who posted it, and in two lines what the other columns say too. */
function PostedBy({ task }: { task: TaskHit }) {
  const name = task.poster ? displayName(task.poster) : null
  const day = taskJobDay(task.datetime)
  const about = [
    // The word at the end of the row says that it is suspended.
    isTaskSuspended(task.suspension) ? taskStatusLabel(task.status) : null,
    task.categories.join(', '),
    name,
  ].filter(Boolean)
  return (
    <>
      <span className="in-table">
        {task.suspension?.posterSuspended ? (
          <StateWord tone="bad">
            {name}
            <span className="visually-hidden">, account disabled</span>
          </StateWord>
        ) : (
          (name ?? '—')
        )}
      </span>
      <span className="in-rows">
        {about.join(' · ')}
        {day ? <span className="row-day"> · {day}</span> : null}
      </span>
    </>
  )
}

function taskOnMap(task: TaskHit): TaskOnMap[] {
  const point = taskCoordinates(task.location)
  if (!point) return []
  const { amount, unit } = budgetWords(task.budget)
  return [
    {
      id: task.id,
      title: task.title,
      href: `${TASKS_PATH}/${task.id}`,
      state: taskState(task),
      tone: taskTone(task),
      about: [
        unit ? `${amount} ${unit}` : amount,
        task.poster ? displayName(task.poster) : null,
      ]
        .filter(Boolean)
        .join(' · '),
      ...point,
    },
  ]
}

