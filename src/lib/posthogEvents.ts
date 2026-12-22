import { inWords } from '@/lib/dossier'

export type ProductEventSpec = {
  event: string
  label: string
}

/**
 * What people do on the website and in the app, in the order it happens.
 * A booking ends with an invoice (BE-155): `job_done_success` is the worker
 * sending it and `order_confirm_success` is the worker marking it paid.
 * `job_verify_success` is gone: nothing has sent it since 12 Oct 2026.
 */
export const DASHBOARD_PRODUCT_EVENTS: ProductEventSpec[] = [
  { event: '$pageview', label: 'Opened a page' },
  { event: 'register_success', label: 'Signed up' },
  { event: 'login_success', label: 'Logged in' },
  { event: 'google_login_success', label: 'Logged in with Google' },
  { event: 'apple_login_success', label: 'Logged in with Apple' },
  { event: 'worker_setup_success', label: 'Finished worker setup' },
  { event: 'task_create_success', label: 'Posted a task' },
  { event: 'task_view', label: 'Looked at a task' },
  { event: 'quote_send_success', label: 'Sent a quote' },
  { event: 'quote_accept_success', label: 'Accepted a quote' },
  { event: 'job_done_success', label: 'Sent an invoice' },
  { event: 'order_confirm_success', label: 'Marked a job paid' },
]

/** An event with no label here still reads as words ("Review submit success"). */
export function productEventLabel(event: string): string {
  return (
    DASHBOARD_PRODUCT_EVENTS.find((row) => row.event === event)?.label ??
    (inWords(event.replace(/^\$/, '')) || event)
  )
}
