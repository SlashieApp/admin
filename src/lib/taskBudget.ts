import { TaskBudgetUnit, TaskPaymentMethod } from '@codegen/schema'

import { moneyWords } from '@/lib/dossier'

/** Longest custom unit the API takes (`INVALID_BUDGET_UNIT` beyond it). */
export const CUSTOM_UNIT_MAX = 30

/** Shown for a task with no budget: workers quote their own price. */
export const OPEN_BUDGET_LABEL = 'Open budget'

/** Budget units in the order the website offers them. */
export const TASK_BUDGET_UNITS: readonly TaskBudgetUnit[] = [
  TaskBudgetUnit.Total,
  TaskBudgetUnit.PerHour,
  TaskBudgetUnit.PerDay,
  TaskBudgetUnit.PerWeek,
  TaskBudgetUnit.PerVisit,
  TaskBudgetUnit.PerItem,
  TaskBudgetUnit.Custom,
]

/** The website's words for each unit, so the panel and the site read the same. */
const UNIT_LABELS: Record<TaskBudgetUnit, string> = {
  [TaskBudgetUnit.Total]: 'Fixed price',
  [TaskBudgetUnit.PerHour]: 'Per hour',
  [TaskBudgetUnit.PerDay]: 'Per day',
  [TaskBudgetUnit.PerWeek]: 'Per week',
  [TaskBudgetUnit.PerVisit]: 'Per visit',
  [TaskBudgetUnit.PerItem]: 'Per item',
  [TaskBudgetUnit.Custom]: 'Custom',
}

/** Payment methods in the order the API always lists them. */
export const TASK_PAYMENT_METHODS: readonly TaskPaymentMethod[] = [
  TaskPaymentMethod.Cash,
  TaskPaymentMethod.BankTransfer,
  TaskPaymentMethod.Card,
]

const PAYMENT_METHOD_LABELS: Record<TaskPaymentMethod, string> = {
  [TaskPaymentMethod.Cash]: 'Cash',
  [TaskPaymentMethod.BankTransfer]: 'Bank transfer',
  [TaskPaymentMethod.Card]: 'Pay by card',
}

export type BudgetUnitSource = {
  unit?: TaskBudgetUnit | string | null
  customUnit?: string | null
} | null

export function budgetUnitOptionLabel(unit: TaskBudgetUnit): string {
  return UNIT_LABELS[unit]
}

/**
 * What a budget's amount is for. A custom unit reads as the poster typed it.
 * Empty when there is no budget, and for a unit this panel does not know.
 */
export function budgetUnitLabel(budget: BudgetUnitSource | undefined): string {
  if (!budget?.unit) return ''
  if (budget.unit === TaskBudgetUnit.Custom) {
    return budget.customUnit?.trim() || UNIT_LABELS[TaskBudgetUnit.Custom]
  }
  return UNIT_LABELS[budget.unit as TaskBudgetUnit] ?? ''
}

/** The same units as they read after an amount: "£55 an hour". */
const UNITS_AFTER_AMOUNT: Record<TaskBudgetUnit, string> = {
  [TaskBudgetUnit.Total]: 'fixed',
  [TaskBudgetUnit.PerHour]: 'an hour',
  [TaskBudgetUnit.PerDay]: 'a day',
  [TaskBudgetUnit.PerWeek]: 'a week',
  [TaskBudgetUnit.PerVisit]: 'a visit',
  [TaskBudgetUnit.PerItem]: 'an item',
  [TaskBudgetUnit.Custom]: '',
}

/** A budget in a list: "£40" and "fixed". An open budget has no unit. */
export function budgetWords(
  budget:
    | (BudgetUnitSource & { amount?: number | null; currency?: string | null })
    | null
    | undefined,
): { amount: string; unit: string } {
  if (budget?.amount == null) return { amount: OPEN_BUDGET_LABEL, unit: '' }
  return {
    amount: moneyWords(budget.amount, budget.currency),
    unit:
      budget.unit === TaskBudgetUnit.Custom
        ? (budget.customUnit?.trim() ?? '')
        : (UNITS_AFTER_AMOUNT[budget.unit as TaskBudgetUnit] ?? ''),
  }
}

export function paymentMethodLabel(method: TaskPaymentMethod): string {
  return PAYMENT_METHOD_LABELS[method]
}

/** The known methods in `values`, once each, in the fixed order. */
export function normalizePaymentMethods(
  values: readonly (string | null | undefined)[] | null | undefined,
): TaskPaymentMethod[] {
  const chosen = new Set(values ?? [])
  return TASK_PAYMENT_METHODS.filter((method) => chosen.has(method))
}

/** "Cash, Bank transfer", or a dash for a task saved without a method. */
export function paymentMethodsLabel(
  values: readonly (string | null | undefined)[] | null | undefined,
): string {
  const methods = normalizePaymentMethods(values)
  return methods.length > 0 ? methods.map(paymentMethodLabel).join(', ') : '—'
}
