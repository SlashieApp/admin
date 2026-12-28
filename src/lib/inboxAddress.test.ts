import { describe, expect, it } from 'vitest'

import {
  inboxPath,
  itemPath,
  parseInboxView,
  type InboxView,
} from './inboxAddress'

/** What the Inbox shows at an address. */
function at(address: string): InboxView {
  const { pathname, searchParams } = new URL(address, 'https://admin.example')
  return parseInboxView(pathname, searchParams)
}

const PLAIN: InboxView = {
  tab: 'all',
  show: 'waiting',
  status: null,
  about: null,
  category: null,
  open: null,
}

describe('parseInboxView', () => {
  it('opens each address on its own tab, with what waits', () => {
    expect(at('/inbox')).toEqual(PLAIN)
    expect(at('/inbox/reports')).toEqual({ ...PLAIN, tab: 'reports' })
    expect(at('/checks')).toEqual({ ...PLAIN, tab: 'checks' })
    expect(at('/feedback')).toEqual({ ...PLAIN, tab: 'feedback' })
  })

  it('reads the addresses from before there was one Inbox', () => {
    expect(at('/inbox/reports?status=OPEN')).toEqual({ ...PLAIN, tab: 'reports' })
    expect(at('/inbox/reports?status=REVIEWED').show).toBe('reviewed')
    expect(at('/inbox/reports?status=ACTIONED&targetType=TASK')).toEqual({
      ...PLAIN,
      tab: 'reports',
      show: 'settled',
      status: 'ACTIONED',
      about: 'TASK',
    })
    expect(at('/feedback?status=REPLIED&category=BUG')).toEqual({
      ...PLAIN,
      tab: 'feedback',
      show: 'settled',
      status: 'REPLIED',
      category: 'BUG',
    })
    // Pages and orders of the old lists mean nothing here.
    expect(at('/feedback?after=f9&first=25&sort=email&dir=asc')).toEqual({
      ...PLAIN,
      tab: 'feedback',
    })
  })

  it('opens one item by its id', () => {
    expect(at('/feedback?id=f1').open).toBe('feedback:f1')
    expect(at('/checks?id=u3').open).toBe('checks:u3')
    expect(at('/inbox?kind=reports&id=r1').open).toBe('reports:r1')
    // All three kinds have ids, so the kind has to be said there.
    expect(at('/inbox?id=r1').open).toBeNull()
  })

  it('takes nothing it does not know', () => {
    expect(at('/inbox/reports?status=REPLIED&targetType=PLANET')).toEqual({
      ...PLAIN,
      tab: 'reports',
    })
    expect(at('/checks?status=REVIEWED').show).toBe('waiting')
    expect(at('/inbox?targetType=TASK&category=BUG')).toEqual(PLAIN)
  })
})

describe('inboxPath', () => {
  it('says only what differs from the Inbox as it opens', () => {
    expect(inboxPath()).toBe('/inbox')
    expect(inboxPath({ ...PLAIN, tab: 'feedback' })).toBe('/feedback')
    expect(inboxPath({ tab: 'reports', show: 'reviewed' })).toBe(
      '/inbox/reports?status=REVIEWED',
    )
    expect(inboxPath({ show: 'settled' })).toBe('/inbox?status=SETTLED')
  })

  it('leaves out what the tab does not have', () => {
    expect(inboxPath({ tab: 'checks', show: 'reviewed' })).toBe('/checks')
    expect(inboxPath({ tab: 'feedback', about: 'TASK' })).toBe('/feedback')
    expect(inboxPath({ about: 'TASK', category: 'BUG' })).toBe('/inbox')
  })

  it('is read back as it was written', () => {
    const views: Partial<InboxView>[] = [
      {},
      { open: 'checks:u3' },
      { tab: 'reports', about: 'MESSAGE', open: 'reports:r1' },
      { tab: 'reports', show: 'settled', status: 'DISMISSED' },
      { tab: 'feedback', show: 'reviewed', category: 'RATING' },
      { tab: 'checks', show: 'settled', open: 'checks:u3' },
    ]
    for (const view of views) {
      expect(at(inboxPath(view))).toEqual({ ...PLAIN, ...view })
    }
  })
})

describe('itemPath', () => {
  it('is a link to one item, on the tab of its kind', () => {
    expect(itemPath('reports', 'r1')).toBe('/inbox/reports?id=r1')
    expect(itemPath('checks', 'u3')).toBe('/checks?id=u3')
    expect(itemPath('feedback', 'f1')).toBe('/feedback?id=f1')
  })
})
