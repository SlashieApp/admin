import type { Metadata } from 'next'
import { Suspense } from 'react'

import { Card } from '@/components/Card'
import { PeriodButton } from '@/components/DashboardControls'
import {
  CountsNow,
  CountsNowWait,
  PeriodNumbers,
  PeriodNumbersWait,
  Visits,
  VisitsLegend,
  VisitsLegendWait,
  VisitsWait,
  WhatPeopleDid,
  WhatPeopleDidWait,
} from '@/components/DashboardReport'
import { Header } from '@/components/Header'
import {
  NeedsYou,
  NeedsYouCount,
  NeedsYouWait,
} from '@/components/NeedsYou'
import { RecordPart } from '@/components/RecordPart'
import {
  comparedWith,
  parseAdminOpsRange,
  periodLabel,
} from '@/lib/opsRange'

export const metadata: Metadata = { title: 'Home' }
export const dynamic = 'force-dynamic'

/**
 * What needs a person comes first, then how Slashie is doing. Each card loads on
 * its own, so slow website numbers never hold up an open report. With a new
 * period those two start again (`key`), for the same reason: what has no key
 * waits for what has to come, and holds up all the rest.
 */
export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string }>
}) {
  const range = parseAdminOpsRange((await searchParams).range)

  return (
    <section className="stack">
      <Header title="Home" />
      <div className="home">
        <RecordPart className="home-needs">
          <Card
            title="Needs you"
            after={
              <Suspense>
                <NeedsYouCount />
              </Suspense>
            }
          >
            <Suspense fallback={<NeedsYouWait />}>
              <NeedsYou />
            </Suspense>
          </Card>
        </RecordPart>

        <RecordPart className="home-numbers">
          <Card
            title="How Slashie is doing"
            after={
              <span className="meta">compared with {comparedWith(range)}</span>
            }
            beside={<PeriodButton range={range} />}
          >
            <Suspense fallback={<PeriodNumbersWait />}>
              <PeriodNumbers range={range} />
            </Suspense>
          </Card>
          <Card title="Right now">
            <Suspense fallback={<CountsNowWait />}>
              <CountsNow range={range} />
            </Suspense>
          </Card>
          <Card
            title="People on the website each day"
            beside={
              <Suspense
                key={range}
                fallback={<VisitsLegendWait range={range} />}
              >
                <VisitsLegend range={range} />
              </Suspense>
            }
          >
            <Suspense key={range} fallback={<VisitsWait />}>
              <Visits range={range} />
            </Suspense>
          </Card>
        </RecordPart>

        <RecordPart className="home-did">
          <Card
            title="What people did"
            after={
              <span className="meta">{periodLabel(range).toLowerCase()}</span>
            }
          >
            <Suspense key={range} fallback={<WhatPeopleDidWait />}>
              <WhatPeopleDid range={range} />
            </Suspense>
          </Card>
        </RecordPart>
      </div>
    </section>
  )
}
