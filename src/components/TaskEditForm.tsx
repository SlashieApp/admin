'use client'

import { useEffect, useState } from 'react'

import { ActionResult, type Result } from '@/components/ActionResult'
import { AdminUpdateTask } from '@/graphql/operations'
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
import { hasFormatting } from '@/lib/taskDescription'
import {
  TASK_STATUSES,
  buildAdminUpdateTaskInput,
  taskEditFormError,
  taskToFormValues,
  type TaskEditFormValues,
} from '@/lib/taskInput'
import { taskStatusLabel } from '@/lib/taskList'
import { useFormValues } from '@/lib/useFormValues'
import { Currency, TaskBudgetUnit } from '@codegen/schema'
import type {
  AdminUpdateTaskMutation,
  TaskPaymentMethod,
} from '@codegen/schema'

type Task = NonNullable<AdminUpdateTaskMutation['adminUpdateTask']>

/** `task` is as the page has it. When that loads again, what was typed stays. */
export function TaskEditForm({
  task,
  onSaved,
}: {
  task: Task
  onSaved: (task: Task) => void
}) {
  const { values, setValues, onLoaded } = useFormValues<TaskEditFormValues>()
  const [saving, setSaving] = useState(false)
  const [result, setResult] = useState<Result | null>(null)

  useEffect(() => {
    onLoaded(taskToFormValues(task))
  }, [task, onLoaded])

  function patch<K extends keyof TaskEditFormValues>(
    key: K,
    value: TaskEditFormValues[K],
  ) {
    setValues((current) => (current ? { ...current, [key]: value } : current))
    setResult(null)
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault()
    if (!values || saving) return
    const formError = taskEditFormError(values, task)
    if (formError) {
      setResult({ tone: 'error', text: formError })
      return
    }
    setSaving(true)
    setResult(null)
    try {
      const answer = await apolloClient.mutate<AdminUpdateTaskMutation>({
        mutation: AdminUpdateTask,
        variables: {
          id: task.id,
          input: buildAdminUpdateTaskInput(values, task),
        },
      })
      const updated = answer.data?.adminUpdateTask
      if (!updated) throw new Error('The API did not send the task back.')
      setValues(taskToFormValues(updated))
      onSaved(updated)
      setResult({ tone: 'ok', text: 'Saved.' })
    } catch (error) {
      setResult({ tone: 'error', text: graphqlErrorMessage(error) })
    } finally {
      setSaving(false)
    }
  }

  if (!values) return null

  return (
    <form className="section form" onSubmit={(e) => void onSubmit(e)}>
      <h2>Edit task</h2>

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
          className="textarea"
          value={values.description}
          onChange={(e) => patch('description', e.target.value)}
          rows={6}
        />
        <span className="field-hint">
          It can be empty.
          {hasFormatting(task.description)
            ? ' This one has bold words or a list. They stay as they are unless you change the text here, which makes all of it plain.'
            : ''}
        </span>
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
          <span className="field-hint">Comma-separated, 1 to 10.</span>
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
        <p className="field-hint">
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
        <p className="field-hint">
          The customer pays the worker directly. Tick every method the task
          accepts.
        </p>
      </fieldset>

      <div className="confirm-actions">
        <button
          className="btn btn-primary"
          type="submit"
          aria-disabled={saving}
        >
          {saving ? 'Saving…' : 'Save changes'}
        </button>
        <ActionResult result={result} />
      </div>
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
