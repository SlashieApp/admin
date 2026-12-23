import type { AdminUpdateTaskInput } from '@codegen/schema'
import {
  Currency,
  TaskBudgetUnit,
  type TaskPaymentMethod,
  TaskStatus,
} from '@codegen/schema'

import {
  CUSTOM_UNIT_MAX,
  TASK_BUDGET_UNITS,
  normalizePaymentMethods,
} from './taskBudget'
import { taskDescriptionText, taskDescriptionToStore } from './taskDescription'

export const TASK_STATUSES = Object.values(TaskStatus)

export type TaskEditFormValues = {
  title: string
  /** The words only. What it is stored as is in `taskDescription.ts`. */
  description: string
  /** Comma-separated, as typed (`AdminUpdateTaskInput.categories`). */
  categories: string
  status: TaskStatus
  locationName: string
  locationAddress: string
  locationLat: string
  locationLng: string
  budgetAmount: string
  budgetCurrency: Currency
  budgetUnit: TaskBudgetUnit
  /** The poster's own unit, sent only with `CUSTOM`. */
  budgetCustomUnit: string
  /** Every method the task accepts (`AdminUpdateTaskInput.paymentMethods`). */
  paymentMethods: TaskPaymentMethod[]
}

export type TaskEditSource = {
  title?: string | null
  description?: string | null
  categories?: readonly string[] | null
  status?: TaskStatus | string | null
  location?: {
    name?: string | null
    address?: string | null
    lat?: number | null
    lng?: number | null
  } | null
  budget?: {
    amount?: number | null
    currency?: Currency | string | null
    unit?: TaskBudgetUnit | string | null
    customUnit?: string | null
  } | null
  paymentMethods?: readonly (TaskPaymentMethod | string)[] | null
}

function asEnum<T extends string>(
  value: string | null | undefined,
  allowed: readonly T[],
  fallback: T,
): T {
  const raw = value?.trim()
  return raw && (allowed as readonly string[]).includes(raw)
    ? (raw as T)
    : fallback
}

export function taskToFormValues(task: TaskEditSource): TaskEditFormValues {
  return {
    title: task.title?.trim() ?? '',
    description: taskDescriptionText(task.description),
    categories: (task.categories ?? []).join(', '),
    status: asEnum(task.status ?? undefined, TASK_STATUSES, TaskStatus.Open),
    locationName: task.location?.name?.trim() ?? '',
    locationAddress: task.location?.address?.trim() ?? '',
    locationLat:
      typeof task.location?.lat === 'number' ? String(task.location.lat) : '',
    locationLng:
      typeof task.location?.lng === 'number' ? String(task.location.lng) : '',
    budgetAmount:
      typeof task.budget?.amount === 'number' ? String(task.budget.amount) : '',
    budgetCurrency: asEnum(
      task.budget?.currency ?? undefined,
      Object.values(Currency),
      Currency.Gbp,
    ),
    budgetUnit: asEnum(
      task.budget?.unit ?? undefined,
      TASK_BUDGET_UNITS,
      TaskBudgetUnit.Total,
    ),
    budgetCustomUnit: task.budget?.customUnit?.trim() ?? '',
    paymentMethods: normalizePaymentMethods(task.paymentMethods),
  }
}

/**
 * What stops the form saving, or null. A task cannot be left with no payment
 * method, but an older one saved without any can still have its other fields
 * edited.
 */
export function taskEditFormError(
  values: TaskEditFormValues,
  task: TaskEditSource,
): string | null {
  const amount = Number.parseFloat(values.budgetAmount)
  if (
    Number.isFinite(amount) &&
    amount > 0 &&
    values.budgetUnit === TaskBudgetUnit.Custom
  ) {
    const custom = values.budgetCustomUnit.trim()
    if (!custom) return 'Enter the custom unit, for example "per room".'
    if (custom.length > CUSTOM_UNIT_MAX) {
      return `Keep the custom unit to ${CUSTOM_UNIT_MAX} characters or fewer.`
    }
  }
  const hadPaymentMethods =
    normalizePaymentMethods(task.paymentMethods).length > 0
  if (hadPaymentMethods && values.paymentMethods.length === 0) {
    return 'Tick at least one payment method.'
  }
  return null
}

/** "Plumbing, Leaky tap" → ["Plumbing", "Leaky tap"]; the API trims, dedupes and checks 1 to 10. */
export function splitCategories(text: string): string[] {
  return text
    .split(',')
    .map((category) => category.trim())
    .filter(Boolean)
}

/** `task` is the one being edited, as the API gave it. */
export function buildAdminUpdateTaskInput(
  values: TaskEditFormValues,
  task: TaskEditSource,
): AdminUpdateTaskInput {
  const lat = Number.parseFloat(values.locationLat)
  const lng = Number.parseFloat(values.locationLng)
  const amount = Number.parseFloat(values.budgetAmount)

  const input: AdminUpdateTaskInput = {
    title: values.title.trim(),
    categories: splitCategories(values.categories),
    status: values.status,
  }

  // The form holds the words without their formatting. Sent back unchanged,
  // they would take the bold and the lists out of the description.
  if (values.description.trim() !== taskDescriptionText(task.description)) {
    input.description = taskDescriptionToStore(values.description)
  }

  if (Number.isFinite(lat) && Number.isFinite(lng) && values.locationName.trim()) {
    input.location = {
      lat,
      lng,
      name: values.locationName.trim(),
      address: values.locationAddress.trim() || values.locationName.trim(),
    }
  }

  if (Number.isFinite(amount) && amount > 0) {
    input.budget = {
      amount,
      currency: values.budgetCurrency,
      unit: values.budgetUnit,
      ...(values.budgetUnit === TaskBudgetUnit.Custom
        ? { customUnit: values.budgetCustomUnit.trim() }
        : {}),
    }
  }

  // An empty list is refused by the API; none ticked leaves the task as it is.
  const paymentMethods = normalizePaymentMethods(values.paymentMethods)
  if (paymentMethods.length > 0) input.paymentMethods = paymentMethods

  return input
}
