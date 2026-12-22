import { describe, expect, it } from 'vitest'

import { hogqlString } from './hogql'
import {
  DASHBOARD_PRODUCT_EVENTS,
  productEventLabel,
} from './posthogEvents'

describe('hogqlString', () => {
  it('quotes and escapes values for HogQL literals', () => {
    expect(hogqlString(`abc`)).toBe(`'abc'`)
    expect(hogqlString(`o'reilly`)).toBe(`'o\\'reilly'`)
  })
})

describe('DASHBOARD_PRODUCT_EVENTS', () => {
  it('includes canonical marketplace success names', () => {
    const names = DASHBOARD_PRODUCT_EVENTS.map((row) => row.event)
    expect(names).toEqual(
      expect.arrayContaining([
        'register_success',
        'login_success',
        'google_login_success',
        'apple_login_success',
        'task_create_success',
        'task_view',
        'worker_setup_success',
        'quote_send_success',
        'quote_accept_success',
        'job_done_success',
        'order_confirm_success',
        '$pageview',
      ]),
    )
  })

  it('leaves out job_verify_success, which nothing sends any more', () => {
    expect(
      DASHBOARD_PRODUCT_EVENTS.some((row) => row.event === 'job_verify_success'),
    ).toBe(false)
  })
})

describe('productEventLabel', () => {
  it('says what a person did, not the event name', () => {
    expect(productEventLabel('$pageview')).toBe('Opened a page')
    expect(productEventLabel('quote_send_success')).toBe('Sent a quote')
    // The worker sends an invoice, then marks it paid (BE-155).
    expect(productEventLabel('job_done_success')).toBe('Sent an invoice')
    expect(productEventLabel('order_confirm_success')).toBe('Marked a job paid')
  })

  it('reads any other event as words', () => {
    expect(productEventLabel('review_submit_success')).toBe(
      'Review submit success',
    )
    expect(productEventLabel('$autocapture')).toBe('Autocapture')
    expect(productEventLabel('$')).toBe('$')
  })
})
