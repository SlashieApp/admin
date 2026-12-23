import { describe, expect, it } from 'vitest'

import { TaskBudgetUnit, TaskPaymentMethod } from '@codegen/schema'

import {
  TASK_BUDGET_UNITS,
  budgetUnitLabel,
  budgetUnitOptionLabel,
  budgetWords,
  normalizePaymentMethods,
  paymentMethodsLabel,
} from './taskBudget'

describe('budget unit labels', () => {
  it('offers every unit the API has', () => {
    expect([...TASK_BUDGET_UNITS].sort()).toEqual(
      Object.values(TaskBudgetUnit).sort(),
    )
    for (const unit of TASK_BUDGET_UNITS) {
      expect(budgetUnitOptionLabel(unit)).not.toBe('')
    }
  })

  it('uses the website wording', () => {
    expect(budgetUnitLabel({ unit: 'TOTAL' })).toBe('Fixed price')
    expect(budgetUnitLabel({ unit: 'PER_WEEK' })).toBe('Per week')
    expect(budgetUnitLabel({ unit: 'PER_VISIT' })).toBe('Per visit')
  })

  it('shows a custom unit as typed', () => {
    expect(budgetUnitLabel({ unit: 'CUSTOM', customUnit: ' per room ' })).toBe(
      'per room',
    )
    expect(budgetUnitLabel({ unit: 'CUSTOM', customUnit: null })).toBe('Custom')
  })

  it('is empty with no budget or an unknown unit', () => {
    expect(budgetUnitLabel(null)).toBe('')
    expect(budgetUnitLabel(undefined)).toBe('')
    expect(budgetUnitLabel({ unit: 'PER_MONTH' })).toBe('')
  })
})

describe('a budget in a list', () => {
  const words = (budget: Parameters<typeof budgetWords>[0]) => {
    const { amount, unit } = budgetWords(budget)
    return `${amount} ${unit}`.trim()
  }

  it('reads as people say it', () => {
    expect(words({ amount: 40, unit: 'TOTAL' })).toBe('£40 fixed')
    expect(words({ amount: 1250, unit: 'PER_WEEK' })).toBe('£1,250 a week')
    expect(words({ amount: 12.5, unit: 'PER_ITEM' })).toBe('£12.50 an item')
    expect(words({ amount: 15, unit: 'CUSTOM', customUnit: ' per room ' })).toBe(
      '£15 per room',
    )
    expect(words({ amount: 15, unit: 'PER_MONTH' })).toBe('£15')
  })

  it('is open with no amount', () => {
    expect(words(null)).toBe('Open budget')
    expect(words({ amount: null, unit: 'TOTAL' })).toBe('Open budget')
  })

  it('has words for every unit but the one the poster names', () => {
    const none = TASK_BUDGET_UNITS.filter(
      (unit) => budgetWords({ amount: 1, unit }).unit === '',
    )
    expect(none).toEqual([TaskBudgetUnit.Custom])
  })
})

describe('payment methods', () => {
  it('lists them in the fixed order, once each', () => {
    expect(
      normalizePaymentMethods(['CARD', 'CASH', 'CASH', 'CHEQUE', null]),
    ).toEqual([TaskPaymentMethod.Cash, TaskPaymentMethod.Card])
  })

  it('reads in plain words', () => {
    expect(paymentMethodsLabel(['BANK_TRANSFER', 'CASH', 'CARD'])).toBe(
      'Cash, Bank transfer, Pay by card',
    )
    expect(paymentMethodsLabel([])).toBe('—')
    expect(paymentMethodsLabel(null)).toBe('—')
  })
})
