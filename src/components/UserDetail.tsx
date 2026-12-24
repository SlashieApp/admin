'use client'

import {
  Ban,
  CalendarClock,
  Copy,
  Mail,
  Megaphone,
  Pencil,
  Phone,
  RotateCcw,
  Sparkles,
  Star,
} from 'lucide-react'
import { useState, type ReactNode } from 'react'

import { AccountPills } from '@/components/AccountPills'
import type { MenuAction } from '@/components/ActionMenu'
import { Card, Lines, PageNote } from '@/components/Card'
import { Question } from '@/components/ConfirmAction'
import { CopyButton } from '@/components/CopyButton'
import { EmailText } from '@/components/EmailText'
import { TextField } from '@/components/FormField'
import { Header } from '@/components/Header'
import { LoadError } from '@/components/LoadError'
import { MoreMenu } from '@/components/MoreMenu'
import { PersonTabs } from '@/components/PersonTabs'
import { useOpened } from '@/components/QuickSearch'
import { SideSheet } from '@/components/SideSheet'
import { StateWord } from '@/components/StateWord'
import { UndoNotice } from '@/components/UndoNotice'
import { RightToWorkCard, WaitingCheck } from '@/components/WorkerRightToWork'
import { proAction, ProCard, ProSheet } from '@/components/WorkerUnlimited'
import { deletionNotice } from '@/lib/accountDeletion'
import { useAgent } from '@/lib/ai/agent'
import {
  analysePerson,
  analyseWorkerApplication,
} from '@/lib/ai/questions'
import {
  countWords,
  displayName,
  formatWhen,
  inWords,
  shortDay,
} from '@/lib/dossier'
import { graphqlErrorMessage } from '@/lib/graphqlErrors'
import { initials } from '@/lib/initials'
import { mailLink, phoneLink } from '@/lib/mailLink'
import { firstName, ratingWords } from '@/lib/person'
import {
  changed,
  endPro,
  loadPerson,
  savePerson,
  setPersonDisabled,
  type Person,
  type PersonChange,
  type PersonWorker,
} from '@/lib/personData'
import { personHit } from '@/lib/quickSearch'
import {
  disabledNotice,
  userDisabledConfirm,
  userDisabledResult,
} from '@/lib/suspension'
import { useSheetValues } from '@/lib/useFormValues'
import { useKeptFocus } from '@/lib/useKeptFocus'
import { useOpenRow } from '@/lib/useOpenRow'
import { usePageTitle } from '@/lib/usePageTitle'
import { accountState } from '@/lib/userList'
import {
  userEditProblem,
  userToFormValues,
  withContactNumber,
} from '@/lib/userInput'
import { useNotice } from '@/lib/useStatusChange'
import { useWaiting } from '@/lib/waitingCounts'

const BACK = { href: '/users', label: 'People' }

/** One person: what waits for us first, then everything about them. */
export function UserDetail({ userId }: { userId: string }) {
  const { row, loading, error, retry, reload, replace } = useOpenRow({
    id: userId,
    load: loadPerson,
  })
  usePageTitle(row && displayName(row))
  useOpened(row && personHit(row))

  if (row) {
    return (
      <PersonPage
        person={row}
        onChanged={reload}
        onSaved={(change) => {
          replace((person) => changed(person, change))
          // What changed with it, such as the state of their tasks (FE-391).
          reload()
        }}
      />
    )
  }
  return (
    <section className="stack">
      <Header title="Person" back={BACK} />
      {error ? (
        <LoadError onRetry={retry}>
          This person could not be loaded. {error}
        </LoadError>
      ) : (
        <p className="muted">
          {loading ? 'Loading person…' : 'Person not found.'}
        </p>
      )}
    </section>
  )
}

function PersonPage({
  person,
  onSaved,
  onChanged,
}: {
  person: Person
  /** What the API sent back. */
  onSaved: (change: PersonChange) => void
  /** Something changed that the API does not send back. */
  onChanged: () => void
}) {
  const { id, worker } = person
  const name = displayName(person)
  const isDisabled = Boolean(person.disabled)
  const leaving = deletionNotice(firstName(person), person.deletionScheduledFor)
  const session = useAgent()
  const { refresh } = useWaiting()
  const { notice, say, closeNotice } = useNotice()
  const [sheet, setSheet] = useState<'edit' | 'pro' | null>(null)
  const [asks, setAsks] = useState<'disable' | 'end-pro' | null>(null)
  const [doing, setDoing] = useState<'disable' | 'end-pro' | null>(null)

  async function run(what: 'disable' | 'end-pro', act: () => Promise<string>) {
    setDoing(what)
    try {
      say({ tone: 'ok', text: await act() })
    } catch (err) {
      say({ tone: 'error', text: graphqlErrorMessage(err) })
    } finally {
      setDoing(null)
    }
  }

  const toggleDisabled = () =>
    run('disable', async () => {
      onSaved(await setPersonDisabled(id, !isDisabled))
      return userDisabledResult(!isDisabled)
    })

  const endGivenPro = () =>
    run('end-pro', async () => {
      await endPro(id)
      onChanged()
      return 'Slashie Pro ended.'
    })

  async function copy(value: string, what: string) {
    try {
      await navigator.clipboard.writeText(value)
      say({ tone: 'ok', text: `Copied the ${what}.` })
    } catch {
      say({ tone: 'error', text: `Could not copy the ${what}.` })
    }
  }

  function onRecorded(text: string) {
    say({ tone: 'ok', text })
    onChanged()
    // One less waits.
    refresh()
  }

  const menu: (MenuAction | null)[] = [
    {
      label: 'Edit details',
      icon: Pencil,
      onChoose: () => setSheet('edit'),
    },
    worker
      ? {
          label: proAction(worker),
          icon: Star,
          onChoose: () => setSheet('pro'),
        }
      : null,
    {
      label: 'Write an announcement to them',
      icon: Megaphone,
      href: `/announcements?to=${id}`,
    },
    {
      label: worker ? 'Analyse worker application' : 'Ask AI about them',
      icon: Sparkles,
      onChoose: () =>
        void session.analyse(
          worker
            ? analyseWorkerApplication({ id, name })
            : analysePerson({ id, name }),
        ),
    },
    {
      label: 'Copy user id',
      icon: Copy,
      onChoose: () => void copy(id, 'user id'),
    },
    worker
      ? {
          label: 'Copy worker id',
          icon: Copy,
          onChoose: () => void copy(worker.id, 'worker id'),
        }
      : null,
    {
      label: isDisabled ? 'Re-enable this person' : 'Disable this person',
      icon: isDisabled ? RotateCcw : Ban,
      apart: true,
      danger: !isDisabled,
      onChoose: () => {
        if (!doing) setAsks('disable')
      },
    },
  ]

  return (
    <section className="stack">
      <Header
        title={name}
        back={BACK}
        actions={
          <>
            <div className="head-wide">
              <button
                type="button"
                className="btn"
                aria-haspopup="dialog"
                onClick={() => setSheet('edit')}
              >
                <Pencil size={16} aria-hidden />
                Edit
              </button>
              <button
                type="button"
                className={isDisabled ? 'btn' : 'btn btn-danger'}
                aria-haspopup="dialog"
                aria-disabled={doing !== null}
                onClick={() => {
                  if (!doing) setAsks('disable')
                }}
              >
                {doing === 'disable'
                  ? 'Updating…'
                  : isDisabled
                    ? 'Re-enable'
                    : 'Disable'}
              </button>
            </div>
            <MoreMenu
              label={`More for ${name}`}
              actions={menu.filter((action) => action !== null)}
            />
          </>
        }
      />
      <Who person={person} name={name} />

      <div className="record">
        <Part className="record-main">
          {isDisabled ? (
            <PageNote
              tone="danger"
              icon={Ban}
              title="This account is disabled"
            >
              {disabledNotice(firstName(person))}
            </PageNote>
          ) : null}
          {leaving ? (
            <PageNote tone="warn" icon={CalendarClock} title={leaving.title}>
              {leaving.text}
            </PageNote>
          ) : null}
          <WaitingCheck person={person} onRecorded={onRecorded} />
          <PersonTabs person={person} />
        </Part>
        <Part className="record-beside">
          {worker ? (
            <RightToWorkCard
              person={person}
              worker={worker}
              onRecorded={onRecorded}
            />
          ) : null}
          <AccountCard person={person} />
        </Part>
        {worker ? (
          <Part className="record-more">
            <WorkerCard worker={worker} />
            <ProCard
              worker={worker}
              ending={doing === 'end-pro'}
              onGive={() => setSheet('pro')}
              onEnd={() => setAsks('end-pro')}
            />
          </Part>
        ) : null}
      </div>

      <EditSheet
        open={sheet === 'edit'}
        person={person}
        onClose={() => setSheet(null)}
        onSaved={(change) => {
          setSheet(null)
          onSaved(change)
          say({ tone: 'ok', text: 'Saved.' })
        }}
      />
      {worker ? (
        <ProSheet
          open={sheet === 'pro'}
          userId={id}
          name={name}
          worker={worker}
          onClose={() => setSheet(null)}
          onGiven={() => {
            setSheet(null)
            onChanged()
            say({ tone: 'ok', text: 'Slashie Pro given.' })
          }}
        />
      ) : null}
      <Question
        open={asks === 'disable'}
        about={name}
        text={userDisabledConfirm(!isDisabled)}
        yes={isDisabled ? 'Re-enable this person' : 'Disable this person'}
        danger={!isDisabled}
        onYes={() => void toggleDisabled()}
        onClose={() => setAsks(null)}
      />
      <Question
        open={asks === 'end-pro'}
        about={name}
        text="End this worker's Slashie Pro now? They go back to Free and the monthly quote limit."
        yes="End Slashie Pro now"
        danger
        onYes={() => void endGivenPro()}
        onClose={() => setAsks(null)}
      />
      <UndoNotice notice={notice} onClose={closeNotice} />
    </section>
  )
}

/** Cards under each other. Some of their buttons go away once they are pressed. */
function Part({
  className,
  children,
}: {
  className: string
  children: ReactNode
}) {
  const part = useKeptFocus<HTMLDivElement>()
  return (
    <div ref={part} tabIndex={-1} className={className}>
      {children}
    </div>
  )
}

/** Under the name: what they are here, and how to reach them. */
function Who({ person, name }: { person: Person; name: string }) {
  const { worker } = person
  const phone = phoneOf(person)
  const facts = worker
    ? [inWords(worker.primaryCategory), ratingWords(worker.ratingSummary)]
    : []
  return (
    <div className="top-who">
      <span className="avatar" aria-hidden>
        {initials(name)}
      </span>
      <div>
        <p className="top-facts">
          <AccountPills user={person} />
          {facts.length ? <span>{facts.join(' · ')}</span> : null}
          <span>Joined {shortDay(person.createdAt)}</span>
        </p>
        <p className="reach">
          <a href={mailLink(person.email)} className="inline-link">
            <Mail size={16} aria-hidden />
            <span>
              <EmailText email={person.email} />
            </span>
          </a>
          {phone ? (
            <a href={phoneLink(phone)} className="inline-link">
              <Phone size={16} aria-hidden />
              {phone}
            </a>
          ) : null}
        </p>
      </div>
    </div>
  )
}

function phoneOf(person: Person): string {
  return (
    person.profile.contactNumber?.trim() ||
    person.worker?.profile.contactNumber?.trim() ||
    ''
  )
}

function AccountCard({ person }: { person: Person }) {
  const account = accountState(person)
  return (
    <Card title="Account">
      <Lines
        facts={[
          [
            'Account',
            <StateWord key="account" tone={account.tone}>
              {account.words}
            </StateWord>,
          ],
          phoneOf(person) ? null : ['Contact number', 'Not given'],
          ['Email verified', yesOrNo(person.emailVerified)],
          ['Phone verified', yesOrNo(person.phoneVerified)],
          ['Joined', formatWhen(person.createdAt)],
          ['User id', <Id key="user" id={person.id} what="the user id" />],
          person.worker
            ? [
                'Worker id',
                <Id key="worker" id={person.worker.id} what="the worker id" />,
              ]
            : null,
        ]}
      />
    </Card>
  )
}

function yesOrNo(value: boolean | null | undefined): string {
  if (value == null) return 'Not known'
  return value ? 'Yes' : 'No'
}

function Id({ id, what }: { id: string; what: string }) {
  return (
    <span className="lines-copy">
      <span className="mono">{id}</span>
      <CopyButton value={id} what={what} className="link-button" />
    </span>
  )
}

/** What a worker says about themselves. */
function WorkerCard({ worker }: { worker: PersonWorker }) {
  const { tagline, bio, skills, yearsExperience } = worker
  return (
    <Card title="Worker">
      {tagline || bio || skills.length ? (
        <div className="card-about">
          {tagline ? <strong>{tagline}</strong> : null}
          {bio ? <p>{bio}</p> : null}
          {skills.length ? <p>Skills: {skills.join(', ')}</p> : null}
        </div>
      ) : null}
      <Lines
        facts={[
          ['Legal name', worker.legalName?.trim() || 'Not given'],
          [
            'Experience',
            yearsExperience == null
              ? 'Not given'
              : countWords(yearsExperience, 'year'),
          ],
          ['Area', worker.serviceAreaLabel || 'Not given'],
        ]}
      />
    </Card>
  )
}

function EditSheet({
  open,
  person,
  onClose,
  onSaved,
}: {
  open: boolean
  person: Person
  onClose: () => void
  onSaved: (change: PersonChange) => void
}) {
  const saved = userToFormValues(person)
  const { values, change, isDirty, problem, fail } = useSheetValues(open, saved)
  const [saving, setSaving] = useState(false)
  const losesTick = saved.phoneVerified && !values.phoneVerified
  const hasNewNumber = values.contactNumber.trim() !== saved.contactNumber

  async function save() {
    if (!isDirty) {
      onClose()
      return
    }
    setSaving(true)
    try {
      onSaved(await savePerson(person.id, values, saved))
    } catch (err) {
      const { text, field } = userEditProblem(graphqlErrorMessage(err))
      fail(text, field)
    } finally {
      setSaving(false)
    }
  }

  return (
    <SideSheet
      open={open}
      title="Edit details"
      isDirty={isDirty}
      busy={saving}
      action="Save changes"
      problem={problem}
      onSubmit={() => void save()}
      onClose={onClose}
    >
      <TextField
        name="name"
        label="Name"
        autoComplete="off"
        value={values.name}
        onChange={(name) => change({ name })}
      />
      <TextField
        type="tel"
        name="contactNumber"
        label="Contact number"
        autoComplete="off"
        hint={
          hasNewNumber && losesTick
            ? 'A new number is not verified yet.'
            : undefined
        }
        value={values.contactNumber}
        error={problem?.field === 'contactNumber' ? problem.text : null}
        onChange={(number) => change(withContactNumber(number, saved))}
      />
      <label className="check">
        <input
          type="checkbox"
          checked={values.emailVerified}
          onChange={(event) => change({ emailVerified: event.target.checked })}
        />
        Email verified
      </label>
      <label className="check">
        <input
          type="checkbox"
          checked={values.phoneVerified}
          onChange={(event) => change({ phoneVerified: event.target.checked })}
        />
        Phone verified
      </label>
    </SideSheet>
  )
}
