import { describe, expect, it } from 'vitest'

import { Currency, TaskBudgetUnit, TaskPaymentMethod } from '@codegen/schema'

import {
  buildAdminUpdateTaskInput,
  splitCategories,
  taskApiProblem,
  taskEditProblem,
  taskToFormValues,
  type TaskEditFormValues,
  type TaskEditSource,
} from './taskInput'

const TASK = {
  title: 'Fix tap',
  description: 'Kitchen leak',
  categories: ['Plumbing', 'Leaky tap'],
  status: 'OPEN',
  location: { name: 'Made-up Town', address: '1 Made-up Street', lat: 1.5, lng: -0.5 },
  budget: { amount: 80, currency: 'GBP', unit: 'TOTAL', customUnit: null },
  paymentMethods: ['CARD', 'CASH'],
}

/** What is sent once someone has typed this. */
function sent(typed: Partial<TaskEditFormValues>, task: TaskEditSource = TASK) {
  const saved = taskToFormValues(task)
  return buildAdminUpdateTaskInput({ ...saved, ...typed }, saved)
}

function problem(
  typed: Partial<TaskEditFormValues>,
  task: TaskEditSource = TASK,
) {
  const saved = taskToFormValues(task)
  return taskEditProblem({ ...saved, ...typed }, saved)
}

describe('taskToFormValues', () => {
  it('fills the form with what the task has', () => {
    expect(taskToFormValues(TASK)).toEqual({
      title: 'Fix tap',
      description: 'Kitchen leak',
      categories: 'Plumbing, Leaky tap',
      status: 'OPEN',
      locationName: 'Made-up Town',
      locationAddress: '1 Made-up Street',
      locationLat: '1.5',
      locationLng: '-0.5',
      budgetAmount: '80',
      budgetCurrency: Currency.Gbp,
      budgetUnit: TaskBudgetUnit.Total,
      budgetCustomUnit: '',
      paymentMethods: [TaskPaymentMethod.Cash, TaskPaymentMethod.Card],
    })
  })
})

describe('buildAdminUpdateTaskInput', () => {
  it('sends only what was changed', () => {
    expect(sent({})).toEqual({})
    expect(sent({ title: ' Fix tap ' })).toEqual({})
    expect(sent({ title: ' Fix the tap ' })).toEqual({ title: 'Fix the tap' })
    expect(sent({ categories: 'plumbing' })).toEqual({ categories: ['plumbing'] })
    // The same list, typed another way.
    expect(sent({ categories: 'Plumbing,Leaky tap,' })).toEqual({})
    expect(
      sent({ paymentMethods: [TaskPaymentMethod.Cash] }),
    ).toEqual({ paymentMethods: [TaskPaymentMethod.Cash] })
  })

  it('sends a place and a budget as a whole', () => {
    expect(sent({ locationAddress: '2 Made-up Street' })).toEqual({
      location: {
        lat: 1.5,
        lng: -0.5,
        name: 'Made-up Town',
        address: '2 Made-up Street',
      },
    })
    // Without an address the name of the place has to do.
    expect(sent({ locationAddress: ' ' }).location?.address).toBe('Made-up Town')
    expect(sent({ budgetAmount: '£1,250.50' })).toEqual({
      budget: { amount: 1250.5, currency: Currency.Gbp, unit: TaskBudgetUnit.Total },
    })
  })

  it('keeps a unit the old type could not express, and a custom unit', () => {
    const weekly = {
      budget: { amount: 60, currency: 'GBP', unit: 'PER_WEEK' },
    }
    expect(sent({ budgetAmount: '70' }, weekly).budget).toEqual({
      amount: 70,
      currency: Currency.Gbp,
      unit: TaskBudgetUnit.PerWeek,
    })
    const custom = {
      budget: { amount: 40, currency: 'GBP', unit: 'CUSTOM', customUnit: ' per room ' },
    }
    expect(taskToFormValues(custom).budgetCustomUnit).toBe('per room')
    expect(sent({ budgetCustomUnit: 'per door' }, custom).budget).toEqual({
      amount: 40,
      currency: Currency.Gbp,
      unit: TaskBudgetUnit.Custom,
      customUnit: 'per door',
    })
  })

  it('leaves the budget as it is without an amount', () => {
    expect(sent({ budgetAmount: '' })).toEqual({})
    const open = { title: 'Open', budget: null, paymentMethods: [] }
    expect(taskToFormValues(open).budgetAmount).toBe('')
    expect(sent({ title: 'Still open' }, open)).toEqual({ title: 'Still open' })
  })

  it('never sends the deprecated hidden flag (suspend with adminSetTaskSuspended)', () => {
    // A suspended task as the API returns it must not leak into the update input.
    const suspended = {
      ...TASK,
      suspension: { bySlashie: true, posterSuspended: false },
    }
    expect(sent({ title: 'Fix the tap' }, suspended)).toEqual({
      title: 'Fix the tap',
    })
    expect(taskToFormValues(suspended)).not.toHaveProperty('hidden')
  })

  // FE-721: the form holds plain words, so sending them back unasked would take
  // the bold and the lists out of the description.
  it('sends the description only when someone changed its words', () => {
    const task = {
      title: 'Paint',
      description: '<p>Two <b>big</b> rooms</p><ul><li>Walls &amp; doors</li></ul>',
    }
    expect(taskToFormValues(task).description).toBe('Two big rooms\n• Walls & doors')
    expect(sent({ title: 'Paint two rooms' }, task)).toEqual({
      title: 'Paint two rooms',
    })
    expect(sent({ description: 'Walls < doors' }, task)).toEqual({
      description: 'Walls &lt; doors',
    })
    expect(sent({ description: ' ' }, task)).toEqual({ description: '' })
  })
})

describe('splitCategories', () => {
  it('splits the typed list as the API does', () => {
    expect(splitCategories(' Plumbing,  Leaky   tap , ,plumbing')).toEqual([
      'Plumbing',
      'Leaky tap',
    ])
    expect(splitCategories('')).toEqual([])
  })
})

describe('taskEditProblem', () => {
  const field = (...typed: Parameters<typeof problem>) => problem(...typed)?.field

  it('passes a form that nobody changed, and a normal change', () => {
    expect(problem({})).toBeNull()
    expect(problem({ title: 'Fix the tap', budgetAmount: '95.50' })).toBeNull()
  })

  it('says each fault at its field', () => {
    expect(problem({ title: ' ' })).toEqual({
      field: 'title',
      text: 'Enter a title.',
    })
    expect(problem({ categories: ' , ' })?.text).toBe('Enter at least one category.')
    expect(
      problem({ categories: Array.from({ length: 11 }, (_, n) => `c${n}`).join() })?.text,
    ).toBe('Enter 10 categories or fewer.')
    expect(field({ categories: 'x'.repeat(65) })).toBe('categories')
    expect(field({ locationName: '' })).toBe('locationName')
    expect(field({ locationLat: '' })).toBe('locationLat')
    expect(field({ locationLat: '91' })).toBe('locationLat')
    expect(field({ locationLng: 'west' })).toBe('locationLng')
  })

  it('wants an amount above 0, or none', () => {
    for (const budgetAmount of ['0', '-5', 'ten', '12,50', '1.234']) {
      expect(field({ budgetAmount })).toBe('budgetAmount')
    }
    expect(problem({ budgetAmount: '' })).toBeNull()
    // Nothing else about a budget can be saved without one.
    expect(problem({ budgetAmount: '', budgetUnit: TaskBudgetUnit.PerDay })).toEqual({
      field: 'budgetAmount',
      text: 'Enter an amount too. Without one the budget stays as it is.',
    })
  })

  it('needs the words for a custom unit, within the limit', () => {
    const custom = { budgetUnit: TaskBudgetUnit.Custom }
    expect(problem(custom)).toEqual({
      field: 'budgetCustomUnit',
      text: 'Enter the custom unit, for example "per room".',
    })
    expect(problem({ ...custom, budgetCustomUnit: 'x'.repeat(31) })?.text).toBe(
      'Keep the custom unit to 30 characters or fewer.',
    )
    expect(problem({ ...custom, budgetCustomUnit: 'per room' })).toBeNull()
  })

  it('will not leave a task with no payment method', () => {
    expect(problem({ paymentMethods: [] })).toEqual({
      field: 'paymentMethods',
      text: 'Tick at least one payment method.',
    })
  })

  it('lets the rest of an older task be edited, whatever that lacks', () => {
    const bare = { title: '', categories: [], location: { name: '' }, paymentMethods: [] }
    expect(problem({ description: 'A word more' }, bare)).toBeNull()
  })
})

describe('taskApiProblem', () => {
  it('says what the API found in words, at the field', () => {
    expect(taskApiProblem('PAYMENT_METHOD_REQUIRED')).toEqual({
      field: 'paymentMethods',
      text: 'Tick at least one payment method.',
    })
    expect(taskApiProblem('INVALID_MAP_LOCATION').field).toBe('locationName')
    expect(taskApiProblem('Something else')).toEqual({
      field: null,
      text: 'Something else',
    })
  })
})
