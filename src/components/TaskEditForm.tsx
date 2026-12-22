'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'

import { AdminTasks, AdminUpdateTask } from '@/graphql/operations'
import { useAgentChanges } from '@/lib/ai/agent'
import { apolloClient } from '@/lib/apollo'
import { graphqlErrorMessage } from '@/lib/graphqlErrors'
import {
  CUSTOM_UNIT_MAX,
  TASK_BUDGET_UNITS,
  TASK_PAYMENT_METHODS,
  budgetUnitOptionLabel,
  normalizePaymentMethods,
  paymentMethodLabel,
} from '@/lib/taskBudget'
import {
  TASK_STATUSES,
  buildAdminUpdateTaskInput,
  taskEditFormError,
  taskToFormValues,
  type TaskEditFormValues,
} from '@/lib/taskInput'
import { TASKS_PATH, taskStatusLabel } from '@/lib/taskList'
import { useFormValues } from '@/lib/useFormValues'
import { Currency, TaskBudgetUnit } from '@codegen/schema'
import type { TaskPaymentMethod } from '@codegen/schema'
import type {
  AdminTasksQuery,
  AdminUpdateTaskMutation,
} from '@codegen/schema'

type Props = {
  taskId: string
  hidePageHead?: boolean
}

export function TaskEditForm({ taskId, hidePageHead }: Props) {
  const router = useRouter()
  const { values, setValues, onLoaded, onSaved } =
    useFormValues<TaskEditFormValues>()
  const [hadPaymentMethods, setHadPaymentMethods] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [saveOk, setSaveOk] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const agentChanges = useAgentChanges()

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoadError(null)
      try {
        const task = await loadTask(taskId)
        if (cancelled) return
        const loaded = taskToFormValues(task)
        onLoaded(loaded)
        setHadPaymentMethods(loaded.paymentMethods.length > 0)
      } catch (error) {
        if (!cancelled) setLoadError(graphqlErrorMessage(error))
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [taskId, agentChanges, onLoaded])

  function patch<K extends keyof TaskEditFormValues>(
    key: K,
    value: TaskEditFormValues[K],
  ) {
    setValues((current) => (current ? { ...current, [key]: value } : current))
    setSaveOk(null)
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault()
    if (!values) return
    setSaveOk(null)
    const formError = taskEditFormError(values, hadPaymentMethods)
    if (formError) {
      setSaveError(formError)
      return
    }
    setSaving(true)
    setSaveError(null)
    try {
      const result = await apolloClient.mutate<AdminUpdateTaskMutation>({
        mutation: AdminUpdateTask,
        variables: {
          id: taskId,
          input: buildAdminUpdateTaskInput(values),
        },
      })
      const updated = result.data?.adminUpdateTask
      if (!updated) throw new Error('The API did not send the task back.')
      const saved = taskToFormValues(updated)
      onSaved(saved)
      setHadPaymentMethods(saved.paymentMethods.length > 0)
      setSaveOk('Saved.')
    } catch (error) {
      setSaveError(graphqlErrorMessage(error))
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <p className="muted">Loading task…</p>
  if (loadError) return <p className="banner banner-error">{loadError}</p>
  if (!values) return <p className="muted">Task not found.</p>

  return (
    <form className="stack form section" onSubmit={(e) => void onSubmit(e)}>
      {hidePageHead ? (
        <h2>Edit task</h2>
      ) : (
        <div className="page-head">
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => router.push(TASKS_PATH)}
          >
            ← Tasks
          </button>
          <h1>Edit task</h1>
          <p className="mono muted">{taskId}</p>
        </div>
      )}

      {saveError ? <p className="banner banner-error">{saveError}</p> : null}
      {saveOk ? <p className="banner banner-ok">{saveOk}</p> : null}

      <label className="field">
        Title
        <input
          className="input"
          value={values.title}
          onChange={(e) => patch('title', e.target.value)}
          required
        />
      </label>

      <label className="field">
        Description
        <textarea
          className="input textarea"
          value={values.description}
          onChange={(e) => patch('description', e.target.value)}
          rows={6}
          required
        />
      </label>

      <div className="grid-2">
        <label className="field">
          Status
          <select
            className="input"
            value={values.status}
            onChange={(e) =>
              patch('status', e.target.value as TaskEditFormValues['status'])
            }
          >
            {TASK_STATUSES.map((status) => (
              <option key={status} value={status}>
                {taskStatusLabel(status)}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Categories
          <input
            className="input"
            value={values.categories}
            onChange={(e) => patch('categories', e.target.value)}
            placeholder="Plumbing, Leaky tap"
          />
          <span className="meta">Comma-separated, 1 to 10.</span>
        </label>
      </div>

      <fieldset className="fieldset">
        <legend>Location</legend>
        <label className="field">
          Name
          <input
            className="input"
            value={values.locationName}
            onChange={(e) => patch('locationName', e.target.value)}
          />
        </label>
        <label className="field">
          Address
          <input
            className="input"
            value={values.locationAddress}
            onChange={(e) => patch('locationAddress', e.target.value)}
          />
        </label>
        <div className="grid-2">
          <label className="field">
            Lat
            <input
              className="input"
              value={values.locationLat}
              onChange={(e) => patch('locationLat', e.target.value)}
            />
          </label>
          <label className="field">
            Lng
            <input
              className="input"
              value={values.locationLng}
              onChange={(e) => patch('locationLng', e.target.value)}
            />
          </label>
        </div>
      </fieldset>

      <fieldset className="fieldset">
        <legend>Budget</legend>
        <div className="grid-2">
          <label className="field">
            Amount
            <input
              className="input"
              type="number"
              min={0}
              step="0.01"
              value={values.budgetAmount}
              onChange={(e) => patch('budgetAmount', e.target.value)}
            />
          </label>
          <label className="field">
            Currency
            <select
              className="input"
              value={values.budgetCurrency}
              onChange={(e) =>
                patch('budgetCurrency', e.target.value as Currency)
              }
            >
              <option value={Currency.Gbp}>GBP</option>
              <option value={Currency.Usd}>USD</option>
            </select>
          </label>
        </div>
        <div className="grid-2">
          <label className="field">
            Unit
            <select
              className="input"
              value={values.budgetUnit}
              onChange={(e) =>
                patch('budgetUnit', e.target.value as TaskBudgetUnit)
              }
            >
              {TASK_BUDGET_UNITS.map((unit) => (
                <option key={unit} value={unit}>
                  {budgetUnitOptionLabel(unit)}
                </option>
              ))}
            </select>
          </label>
          {values.budgetUnit === TaskBudgetUnit.Custom ? (
            <label className="field">
              Custom unit
              <input
                className="input"
                value={values.budgetCustomUnit}
                maxLength={CUSTOM_UNIT_MAX}
                placeholder="per room"
                onChange={(e) => patch('budgetCustomUnit', e.target.value)}
              />
            </label>
          ) : null}
        </div>
        <p className="muted">
          Leave the amount empty to keep the budget as it is. An open budget
          has no amount.
        </p>
      </fieldset>

      <fieldset className="fieldset">
        <legend>Payment methods</legend>
        {TASK_PAYMENT_METHODS.map((method) => (
          <label className="check" key={method}>
            <input
              type="checkbox"
              checked={values.paymentMethods.includes(method)}
              onChange={(e) =>
                patch(
                  'paymentMethods',
                  togglePaymentMethod(
                    values.paymentMethods,
                    method,
                    e.target.checked,
                  ),
                )
              }
            />
            {paymentMethodLabel(method)}
          </label>
        ))}
        <p className="muted">
          The customer pays the worker directly. Tick every method the task
          accepts.
        </p>
      </fieldset>

      <button className="btn btn-primary" type="submit" disabled={saving}>
        {saving ? 'Saving…' : 'Save changes'}
      </button>
    </form>
  )
}

function togglePaymentMethod(
  current: readonly TaskPaymentMethod[],
  method: TaskPaymentMethod,
  on: boolean,
): TaskPaymentMethod[] {
  return normalizePaymentMethods(
    on ? [...current, method] : current.filter((value) => value !== method),
  )
}

async function loadTask(
  id: string,
): Promise<AdminTasksQuery['adminTasks']['items'][number]> {
  const result = await apolloClient.query<AdminTasksQuery>({
    query: AdminTasks,
    variables: { filter: { id }, first: 1 },
    fetchPolicy: 'network-only',
  })
  const task = result.data?.adminTasks.items[0]
  if (!task) throw new Error('Task not found')
  return task
}
