import { describe, expect, it } from 'vitest'

import { TaskBudgetUnit, TaskPaymentMethod } from '@codegen/schema'

import {
  TASK_BUDGET_UNITS,
  budgetUnitLabel,
  budgetUnitOptionLabel,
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
