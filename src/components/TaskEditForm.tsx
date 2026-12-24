'use client'

import { useState, type ComponentProps } from 'react'

import { FormField, TextField } from '@/components/FormField'
import { SideSheet } from '@/components/SideSheet'
import { graphqlErrorMessage } from '@/lib/graphqlErrors'
import {
  CUSTOM_UNIT_MAX,
  TASK_BUDGET_UNITS,
  TASK_PAYMENT_METHODS,
  budgetUnitOptionLabel,
  normalizePaymentMethods,
  paymentMethodLabel,
} from '@/lib/taskBudget'
import { saveTask, type Task } from '@/lib/taskData'
import { hasFormatting } from '@/lib/taskDescription'
import {
  TASK_STATUSES,
  buildAdminUpdateTaskInput,
  taskApiProblem,
  taskEditProblem,
  taskToFormValues,
  type TaskEditFormValues,
} from '@/lib/taskInput'
import { taskStatusLabel } from '@/lib/taskList'
import { useSheetValues } from '@/lib/useFormValues'
import { Currency, TaskBudgetUnit } from '@codegen/schema'

/** The fields that hold a line of text. */
type TextName = {
  [Name in keyof TaskEditFormValues]: string extends TaskEditFormValues[Name]
    ? Name
    : never
}[keyof TaskEditFormValues]

/** `task` is as the page has it. When that loads again, what was typed stays. */
export function TaskEditForm({
  open,
  task,
  onClose,
  onSaved,
}: {
  open: boolean
  task: Task
  onClose: () => void
  onSaved: (task: Task) => void
}) {
  const saved = taskToFormValues(task)
  const { values, change, isDirty, problem, fail } = useSheetValues(open, saved)
  const [saving, setSaving] = useState(false)
  const wrong = (name: keyof TaskEditFormValues) =>
    problem?.field === name ? problem.text : null

  async function save() {
    const input = buildAdminUpdateTaskInput(values, saved)
    const found = taskEditProblem(values, saved)
    if (found) {
      fail(found.text, found.field)
      return
    }
    // Nothing that counts was changed.
    if (Object.keys(input).length === 0) {
      onClose()
      return
    }
    setSaving(true)
    try {
      onSaved(await saveTask(task.id, input))
    } catch (err) {
      const { text, field } = taskApiProblem(graphqlErrorMessage(err))
      fail(text, field)
    } finally {
      setSaving(false)
    }
  }

  function text(
    name: TextName,
    label: string,
    more?: Pick<
      ComponentProps<typeof TextField>,
      'hint' | 'inputMode' | 'maxLength' | 'placeholder'
    >,
  ) {
    return (
      <TextField
        name={name}
        label={label}
        autoComplete="off"
        value={values[name]}
        error={wrong(name)}
        onChange={(value) => change({ [name]: value })}
        {...more}
      />
    )
  }

  return (
    <SideSheet
      open={open}
      title="Edit task"
      isDirty={isDirty}
      busy={saving}
      action="Save changes"
      problem={problem}
      onSubmit={() => void save()}
      onClose={onClose}
    >
      {text('title', 'Title')}
      <FormField
        label="Description"
        hint={
          <>
            It can be empty.
            {hasFormatting(task.description)
              ? ' This one has bold words or a list. They stay as they are unless you change the text here, which makes all of it plain.'
              : ''}
          </>
        }
      >
        {(ties) => (
          <textarea
            {...ties}
            name="description"
            className="textarea"
            rows={6}
            value={values.description}
            onChange={(event) => change({ description: event.target.value })}
          />
        )}
      </FormField>
      <div className="grid-2">
        <FormField
          label="Status"
          error={wrong('status')}
          hint={
            values.status === saved.status
              ? undefined
              : 'Its quotes and bookings stay as they are, and nobody is told.'
          }
        >
          {(ties) => (
            <select
              {...ties}
              name="status"
              className="input"
              value={values.status}
              onChange={(event) =>
                change({
                  status: event.target.value as TaskEditFormValues['status'],
                })
              }
            >
              {TASK_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {taskStatusLabel(status)}
                </option>
              ))}
            </select>
          )}
        </FormField>
        {text('categories', 'Categories', {
          hint: 'Comma-separated, 1 to 10.',
          placeholder: 'Plumbing, Leaky tap',
        })}
      </div>

      <fieldset className="fieldset">
        <legend>Location</legend>
        {text('locationName', 'Name')}
        {text('locationAddress', 'Address')}
        {/* No number keys: those of an iPhone have no minus. */}
        <div className="grid-2">
          {text('locationLat', 'Lat')}
          {text('locationLng', 'Lng')}
        </div>
      </fieldset>

      <fieldset className="fieldset">
        <legend>Budget</legend>
        <div className="grid-2">
          {text('budgetAmount', 'Amount', { inputMode: 'decimal' })}
          <FormField label="Currency">
            {(ties) => (
              <select
                {...ties}
                name="budgetCurrency"
                className="input"
                value={values.budgetCurrency}
                onChange={(event) =>
                  change({ budgetCurrency: event.target.value as Currency })
                }
              >
                <option value={Currency.Gbp}>GBP</option>
                <option value={Currency.Usd}>USD</option>
              </select>
            )}
          </FormField>
          <FormField label="Unit">
            {(ties) => (
              <select
                {...ties}
                name="budgetUnit"
                className="input"
                value={values.budgetUnit}
                onChange={(event) =>
                  change({ budgetUnit: event.target.value as TaskBudgetUnit })
                }
              >
                {TASK_BUDGET_UNITS.map((unit) => (
                  <option key={unit} value={unit}>
                    {budgetUnitOptionLabel(unit)}
                  </option>
                ))}
              </select>
            )}
          </FormField>
          {values.budgetUnit === TaskBudgetUnit.Custom
            ? text('budgetCustomUnit', 'Custom unit', {
                maxLength: CUSTOM_UNIT_MAX,
                placeholder: 'per room',
              })
            : null}
        </div>
        <p className="field-hint">
          Leave the amount empty to keep the budget as it is. An open budget has
          no amount.
        </p>
      </fieldset>

      <PaymentMethods
        value={values.paymentMethods}
        error={wrong('paymentMethods')}
        onChange={(paymentMethods) => change({ paymentMethods })}
      />
    </SideSheet>
  )
}

function PaymentMethods({
  value,
  error,
  onChange,
}: {
  value: TaskEditFormValues['paymentMethods']
  error: string | null
  onChange: (value: TaskEditFormValues['paymentMethods']) => void
}) {
  return (
    <fieldset
      className="fieldset"
      aria-describedby={error ? 'payment-error' : undefined}
    >
      <legend>Payment methods</legend>
      {TASK_PAYMENT_METHODS.map((method) => (
        <label className="check" key={method}>
          <input
            type="checkbox"
            name="paymentMethods"
            aria-invalid={error ? true : undefined}
            checked={value.includes(method)}
            onChange={(event) =>
              onChange(
                normalizePaymentMethods(
                  event.target.checked
                    ? [...value, method]
                    : value.filter((one) => one !== method),
                ),
              )
            }
          />
          {paymentMethodLabel(method)}
        </label>
      ))}
      {error ? (
        <p id="payment-error" className="field-error" role="alert">
          {error}
        </p>
      ) : null}
      <p className="field-hint">
        The customer pays the worker directly. Tick every method the task
        accepts.
      </p>
    </fieldset>
  )
}
