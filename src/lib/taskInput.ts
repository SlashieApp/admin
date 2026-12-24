import type { AdminUpdateTaskInput } from '@codegen/schema'
import {
  Currency,
  TaskBudgetUnit,
  type TaskPaymentMethod,
  TaskStatus,
} from '@codegen/schema'

import { sameValues } from './keepEdits'
import {
  CUSTOM_UNIT_MAX,
  TASK_BUDGET_UNITS,
  normalizePaymentMethods,
} from './taskBudget'
import { taskDescriptionText, taskDescriptionToStore } from './taskDescription'
import type { FormProblem } from './useFormValues'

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
  /** Empty: the budget stays as it is. */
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

/** The API's limits for categories. */
const CATEGORIES_MAX = 10
const CATEGORY_LENGTH_MAX = 64

/** "Plumbing, Leaky tap" → ["Plumbing", "Leaky tap"]. One said twice counts once, as in the API. */
export function splitCategories(text: string): string[] {
  const byKey = new Map<string, string>()
  for (const part of text.split(',')) {
    const category = part.trim().replace(/\s+/g, ' ')
    const key = category.toLocaleLowerCase()
    if (category && !byKey.has(key)) byKey.set(key, category)
  }
  return [...byKey.values()]
}

/** "£1,250.50" → 1250.5. A comma only parts thousands: "12,50" is no amount. */
function amountIn(text: string): number | null {
  const plain = text.replace(/[£$\s]/g, '')
  if (!/^(\d+|\d{1,3}(,\d{3})+)(\.\d{1,2})?$/.test(plain)) return null
  return Number(plain.replaceAll(',', '')) || null
}

/** Whether one of these fields says something else than what is saved. */
function hasChanged(
  values: TaskEditFormValues,
  saved: TaskEditFormValues,
  fields: readonly (keyof TaskEditFormValues)[],
): boolean {
  const pick = (from: TaskEditFormValues) =>
    fields.map((field) =>
      typeof from[field] === 'string' ? from[field].trim() : from[field],
    )
  return !sameValues(pick(values), pick(saved))
}

const LOCATION = [
  'locationName',
  'locationAddress',
  'locationLat',
  'locationLng',
] as const

function budgetHasChanged(
  values: TaskEditFormValues,
  saved: TaskEditFormValues,
): boolean {
  const isCustom = values.budgetUnit === TaskBudgetUnit.Custom
  return hasChanged(values, saved, [
    'budgetAmount',
    'budgetCurrency',
    'budgetUnit',
    ...(isCustom ? (['budgetCustomUnit'] as const) : []),
  ])
}

/**
 * What stops the form saving, with the field it is about, or null. Only what
 * was changed is looked at: an older task that lacks something, such as a way to
 * pay, can still have the rest of it edited.
 */
export function taskEditProblem(
  values: TaskEditFormValues,
  saved: TaskEditFormValues,
): FormProblem | null {
  if (hasChanged(values, saved, ['title']) && !values.title.trim()) {
    return { field: 'title', text: 'Enter a title.' }
  }
  if (hasChanged(values, saved, ['categories'])) {
    const text = categoriesProblem(splitCategories(values.categories))
    if (text) return { field: 'categories', text }
  }
  if (hasChanged(values, saved, LOCATION)) {
    if (!values.locationName.trim()) {
      return { field: 'locationName', text: 'Enter a name for the place.' }
    }
    if (!isWithin(values.locationLat, 90)) {
      return {
        field: 'locationLat',
        text: 'Enter a latitude, a number from -90 to 90.',
      }
    }
    if (!isWithin(values.locationLng, 180)) {
      return {
        field: 'locationLng',
        text: 'Enter a longitude, a number from -180 to 180.',
      }
    }
  }
  if (budgetHasChanged(values, saved)) {
    const problem = budgetProblem(values, saved)
    if (problem) return problem
  }
  if (saved.paymentMethods.length > 0 && values.paymentMethods.length === 0) {
    return {
      field: 'paymentMethods',
      text: 'Tick at least one payment method.',
    }
  }
  return null
}

function categoriesProblem(categories: readonly string[]): string | null {
  if (categories.length === 0) return 'Enter at least one category.'
  if (categories.some((one) => one.length > CATEGORY_LENGTH_MAX)) {
    return `Keep each category to ${CATEGORY_LENGTH_MAX} characters or fewer.`
  }
  return categories.length > CATEGORIES_MAX
    ? `Enter ${CATEGORIES_MAX} categories or fewer.`
    : null
}

/** `Number('')` would be 0. */
function isWithin(text: string, limit: number): boolean {
  return text.trim() !== '' && Math.abs(Number(text)) <= limit
}

function budgetProblem(
  values: TaskEditFormValues,
  saved: TaskEditFormValues,
): FormProblem | null {
  if (!values.budgetAmount.trim()) {
    // Emptied, it stays as it is. But then nothing else about it can change.
    const { budgetCurrency, budgetUnit, budgetCustomUnit } = saved
    const rest = { ...values, budgetCurrency, budgetUnit, budgetCustomUnit }
    return sameValues(rest, values)
      ? null
      : {
          field: 'budgetAmount',
          text: 'Enter an amount too. Without one the budget stays as it is.',
        }
  }
  if (!amountIn(values.budgetAmount)) {
    return {
      field: 'budgetAmount',
      text: 'Enter an amount above 0, or leave it empty to keep the budget as it is.',
    }
  }
  if (values.budgetUnit !== TaskBudgetUnit.Custom) return null
  const custom = values.budgetCustomUnit.trim()
  if (!custom) {
    return {
      field: 'budgetCustomUnit',
      text: 'Enter the custom unit, for example "per room".',
    }
  }
  return custom.length > CUSTOM_UNIT_MAX
    ? {
        field: 'budgetCustomUnit',
        text: `Keep the custom unit to ${CUSTOM_UNIT_MAX} characters or fewer.`,
      }
    : null
}

/**
 * Only what was changed: the API leaves the rest as it is. Sending all of it
 * would put back what the person who posted it changed in the meantime.
 */
export function buildAdminUpdateTaskInput(
  values: TaskEditFormValues,
  /** As the form had them when nothing was typed yet. */
  saved: TaskEditFormValues,
): AdminUpdateTaskInput {
  const input: AdminUpdateTaskInput = {}
  if (hasChanged(values, saved, ['title'])) input.title = values.title.trim()

  // The form holds the words without their formatting. Sent back unchanged,
  // they would take the bold and the lists out of the description.
  if (hasChanged(values, saved, ['description'])) {
    input.description = taskDescriptionToStore(values.description)
  }
  if (values.status !== saved.status) input.status = values.status

  const categories = splitCategories(values.categories)
  if (!sameValues(categories, splitCategories(saved.categories))) {
    input.categories = categories
  }

  if (hasChanged(values, saved, LOCATION)) {
    const name = values.locationName.trim()
    input.location = {
      lat: Number(values.locationLat),
      lng: Number(values.locationLng),
      name,
      address: values.locationAddress.trim() || name,
    }
  }

  const amount = amountIn(values.budgetAmount)
  if (amount && budgetHasChanged(values, saved)) {
    input.budget = {
      amount,
      currency: values.budgetCurrency,
      unit: values.budgetUnit,
      ...(values.budgetUnit === TaskBudgetUnit.Custom
        ? { customUnit: values.budgetCustomUnit.trim() }
        : {}),
    }
  }

  if (!sameValues(values.paymentMethods, saved.paymentMethods)) {
    input.paymentMethods = values.paymentMethods
  }
  return input
}

/** Why the API did not save it, in words, and which field that is about. */
const API_PROBLEMS: Record<string, FormProblem> = {
  TITLE_REQUIRED: { field: 'title', text: 'Enter a title.' },
  CATEGORY_REQUIRED: {
    field: 'categories',
    text: 'Enter at least one category.',
  },
  CATEGORY_TOO_LONG: {
    field: 'categories',
    text: `Keep each category to ${CATEGORY_LENGTH_MAX} characters or fewer.`,
  },
  TOO_MANY_CATEGORIES: {
    field: 'categories',
    text: `Enter ${CATEGORIES_MAX} categories or fewer.`,
  },
  INVALID_MAP_LOCATION: {
    field: 'locationName',
    text: 'The API does not know this place. Check its name, address, latitude and longitude.',
  },
  INVALID_BUDGET: { field: 'budgetAmount', text: 'Enter an amount above 0.' },
  INVALID_BUDGET_UNIT: {
    field: 'budgetCustomUnit',
    text: `Enter a custom unit of ${CUSTOM_UNIT_MAX} characters or fewer.`,
  },
  // A budget needs a way to pay it.
  PAYMENT_METHOD_REQUIRED: {
    field: 'paymentMethods',
    text: 'Tick at least one payment method.',
  },
  INVALID_TASK_STATUS: {
    field: 'status',
    text: 'The API does not take this status.',
  },
}

export function taskApiProblem(message: string): FormProblem {
  return API_PROBLEMS[message.trim()] ?? { field: null, text: message }
}
