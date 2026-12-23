import { describe, expect, it } from 'vitest'

import { Currency, TaskBudgetUnit, TaskPaymentMethod } from '@codegen/schema'

import {
  buildAdminUpdateTaskInput,
  splitCategories,
  taskEditFormError,
  taskToFormValues,
} from './taskInput'

describe('taskToFormValues + buildAdminUpdateTaskInput', () => {
  it('round-trips god-mode fields', () => {
    const task = {
      title: 'Fix tap',
      description: 'Kitchen leak',
      categories: ['Plumbing', 'Leaky tap'],
      status: 'OPEN',
      location: {
        name: 'Clapham',
        address: '1 High St',
        lat: 51.46,
        lng: -0.14,
      },
      budget: {
        amount: 80,
        currency: Currency.Gbp,
        unit: TaskBudgetUnit.Total,
        customUnit: null,
      },
      paymentMethods: [TaskPaymentMethod.Card, TaskPaymentMethod.Cash],
    }

    expect(buildAdminUpdateTaskInput(taskToFormValues(task), task)).toEqual({
      title: 'Fix tap',
      categories: ['Plumbing', 'Leaky tap'],
      status: 'OPEN',
      location: {
        lat: 51.46,
        lng: -0.14,
        name: 'Clapham',
        address: '1 High St',
      },
      budget: {
        amount: 80,
        currency: Currency.Gbp,
        unit: TaskBudgetUnit.Total,
      },
      paymentMethods: [TaskPaymentMethod.Cash, TaskPaymentMethod.Card],
    })
  })

  it('keeps a unit the old type could not express, and a custom unit', () => {
    const weekly = {
      title: 'Clean',
      budget: { amount: 60, currency: 'GBP', unit: 'PER_WEEK' },
      paymentMethods: ['BANK_TRANSFER'],
    }
    expect(
      buildAdminUpdateTaskInput(taskToFormValues(weekly), weekly).budget,
    ).toEqual({
      amount: 60,
      currency: Currency.Gbp,
      unit: TaskBudgetUnit.PerWeek,
    })

    const task = {
      title: 'Paint',
      budget: { amount: 40, currency: 'GBP', unit: 'CUSTOM', customUnit: ' per room ' },
      paymentMethods: ['CASH'],
    }
    const custom = taskToFormValues(task)
    expect(custom.budgetCustomUnit).toBe('per room')
    expect(buildAdminUpdateTaskInput(custom, task).budget).toEqual({
      amount: 40,
      currency: Currency.Gbp,
      unit: TaskBudgetUnit.Custom,
      customUnit: 'per room',
    })
  })

  it('leaves an open budget and an empty method list out of the update', () => {
    const task = { title: 'Open', budget: null, paymentMethods: [] }
    const values = taskToFormValues(task)
    expect(values.budgetAmount).toBe('')
    const input = buildAdminUpdateTaskInput(values, task)
    expect(input.budget).toBeUndefined()
    expect(input.paymentMethods).toBeUndefined()
  })

  it('omits incomplete location / budget', () => {
    const task = { title: 'Draft', description: 'TBD', status: 'DRAFT' }
    const input = buildAdminUpdateTaskInput(taskToFormValues(task), task)
    expect(input.location).toBeUndefined()
    expect(input.budget).toBeUndefined()
  })

  it('never sends the deprecated hidden flag (suspend with adminSetTaskSuspended)', () => {
    // A suspended task as the API returns it must not leak into the update input.
    const suspendedTask = {
      title: 'Fix tap',
      description: 'Kitchen leak',
      status: 'OPEN',
      suspension: { bySlashie: true, posterSuspended: false },
    }
    const values = taskToFormValues(suspendedTask)
    expect(buildAdminUpdateTaskInput(values, suspendedTask)).not.toHaveProperty('hidden')
    expect(values).not.toHaveProperty('hidden')
  })

  // FE-721: the form holds plain words, so sending them back unasked would take
  // the bold and the lists out of the description.
  it('sends the description only when someone changed its words', () => {
    const task = {
      title: 'Paint',
      description: '<p>Two <b>big</b> rooms</p><ul><li>Walls &amp; doors</li></ul>',
    }
    const values = taskToFormValues(task)
    expect(values.description).toBe('Two big rooms\n• Walls & doors')
    expect(
      buildAdminUpdateTaskInput({ ...values, title: 'Paint two rooms' }, task),
    ).not.toHaveProperty('description')
    expect(
      buildAdminUpdateTaskInput({ ...values, description: 'Walls < doors' }, task)
        .description,
    ).toBe('Walls &lt; doors')
    expect(
      buildAdminUpdateTaskInput({ ...values, description: ' ' }, task).description,
    ).toBe('')
  })
})

describe('splitCategories', () => {
  it('splits the typed list and drops blanks', () => {
    expect(splitCategories(' Plumbing,  Leaky tap , ,')).toEqual(['Plumbing', 'Leaky tap'])
    expect(splitCategories('')).toEqual([])
  })

  it('shows existing categories as one comma-separated field', () => {
    expect(taskToFormValues({ categories: ['Plumbing', 'Leaky tap'] }).categories).toBe(
      'Plumbing, Leaky tap',
    )
  })
})

describe('taskEditFormError', () => {
  const task = {
    title: 'Fix tap',
    budget: { amount: 80, currency: 'GBP', unit: 'TOTAL' },
    paymentMethods: ['CASH'],
  }
  const base = taskToFormValues(task)

  it('passes a normal form', () => {
    expect(taskEditFormError(base, task)).toBeNull()
  })

  it('needs the words for a custom unit, within the limit', () => {
    const custom = { ...base, budgetUnit: TaskBudgetUnit.Custom }
    expect(taskEditFormError(custom, task)).toContain('custom unit')
    expect(
      taskEditFormError({ ...custom, budgetCustomUnit: 'x'.repeat(31) }, task),
    ).toContain('30 characters')
    expect(
      taskEditFormError({ ...custom, budgetCustomUnit: 'per room' }, task),
    ).toBeNull()
    // No amount: the budget is not sent, so the unit does not matter.
    expect(taskEditFormError({ ...custom, budgetAmount: '' }, task)).toBeNull()
  })

  it('will not leave a task with no payment method', () => {
    const none = { ...base, paymentMethods: [] }
    expect(taskEditFormError(none, task)).toBe('Tick at least one payment method.')
    // An older task saved without one can still be edited.
    expect(taskEditFormError(none, { ...task, paymentMethods: [] })).toBeNull()
  })
})
