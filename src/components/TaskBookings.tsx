import { Fragment } from 'react'

import { Card, Lines } from '@/components/Card'
import { PersonLine } from '@/components/PersonLine'
import { StateWord } from '@/components/StateWord'
import {
  bookingFacts,
  bookingLog,
  bookingState,
  bookingSteps,
  type BookingStep,
} from '@/lib/bookingSteps'
import { moneyWords, newestFirst, shortWhen } from '@/lib/dossier'
import type { Booking, Dossier } from '@/lib/taskData'
import type { TaskPerson } from '@/lib/taskDossier'

type People = ReadonlyMap<string, TaskPerson>

/** Who is booked and how far that is, then the bookings from before a reopen. */
export function TaskBookings({
  bookings,
  activity,
  people,
}: {
  bookings: readonly Booking[]
  activity: Dossier['activity']
  people: People
}) {
  const several = bookings.length > 1
  return (
    <Card
      title={several ? 'Bookings' : 'Booking'}
      after={several ? <span className="pill">{bookings.length}</span> : null}
    >
      {newestFirst(bookings).map((booking, index) => (
        <Fragment key={booking.id}>
          {index > 0 ? <h3 className="card-sub">Earlier</h3> : null}
          <OneBooking booking={booking} activity={activity} people={people} />
        </Fragment>
      ))}
      {several ? (
        <p className="card-note">
          Newest first. A cancelled booking stays here after the task is
          reopened.
        </p>
      ) : null}
    </Card>
  )
}

function OneBooking({
  booking,
  activity,
  people,
}: {
  booking: Booking
  activity: Dossier['activity']
  people: People
}) {
  const { workerUserId, agreedPrice } = booking
  const worker = people.get(workerUserId)
  const log = bookingLog(booking, activity)
  const steps = bookingSteps(booking, log)
  const state = bookingState(booking.status)
  return (
    <div className="booking">
      {steps ? <Progress steps={steps} /> : null}
      <PersonLine
        id={workerUserId}
        name={worker?.name ?? 'Unknown worker'}
        isDisabled={worker?.isDisabled}
        under={`Made ${shortWhen(booking.createdAt)}`}
        end={
          <>
            <span className="figure">
              {moneyWords(agreedPrice?.amount, agreedPrice?.currency)}
            </span>
            <StateWord tone={state.tone}>{state.words}</StateWord>
          </>
        }
      />
      <Lines facts={bookingFacts(booking, log, people)} />
    </div>
  )
}

function Progress({ steps }: { steps: readonly BookingStep[] }) {
  return (
    <ol className="progress" aria-label="How far the booking is">
      {steps.map(({ words, isReached, isNow }) => (
        <li
          key={words}
          className={isReached ? 'is-reached' : undefined}
          aria-current={isNow ? 'step' : undefined}
        >
          {words}
        </li>
      ))}
    </ol>
  )
}
