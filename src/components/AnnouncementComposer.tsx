'use client'

import { CombinedGraphQLErrors } from '@apollo/client/errors'
import type { AdminSendSystemFlashMutation } from '@codegen/schema'
import {
  CircleCheck,
  Plus,
  TriangleAlert,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react'
import { useId, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'

import { AnnouncementPreview } from '@/components/AnnouncementPreview'
import { Question } from '@/components/ConfirmAction'
import { FormField, TextField } from '@/components/FormField'
import { Header } from '@/components/Header'
import { PersonPicker } from '@/components/QuickSearch'
import { AdminSendSystemFlash } from '@/graphql/operations'
import {
  ANNOUNCEMENT_BODY_MAX,
  ANNOUNCEMENT_COHORTS,
  ANNOUNCEMENT_DEFAULTS,
  ANNOUNCEMENT_TITLE_MAX,
  ANNOUNCEMENT_USER_IDS_MAX,
  announcementFor,
  announcementKey,
  announcementProblem,
  canSendAnnouncement,
  checkLine,
  firstProblem,
  isHttpsUrl,
  isRefusal,
  parseAnnouncement,
  parseUserIds,
  peopleCount,
  recipientWords,
  sendQuestion,
  toAnnouncementInput,
  unsureSendMessage,
  type AnnouncementCohortKey,
  type AnnouncementDraft,
  type AnnouncementField,
  type AnnouncementFormValues,
  type Recipient,
  type RecipientCheck,
} from '@/lib/announcement'
import { apolloClient } from '@/lib/apollo'
import { DOUBLE_PRESS_MS } from '@/lib/doublePress'
import { countWords } from '@/lib/dossier'
import { graphqlErrorMessage } from '@/lib/graphqlErrors'
import { useDraft } from '@/lib/useDraft'
import { findPeople } from '@/lib/useFound'
import { useProblemFocus, type FormProblem } from '@/lib/useFormValues'
import { useOpenRow } from '@/lib/useOpenRow'

type Payload = AdminSendSystemFlashMutation['adminSendSystemFlash']

async function runAnnouncement(
  draft: AnnouncementDraft,
  dryRun: boolean,
): Promise<Payload> {
  const result = await apolloClient.mutate<AdminSendSystemFlashMutation>({
    mutation: AdminSendSystemFlash,
    variables: { input: toAnnouncementInput(draft, dryRun) },
  })
  const payload = result.data?.adminSendSystemFlash
  if (!payload) throw new Error('adminSendSystemFlash returned nothing')
  return payload
}

/** The name of someone a link asks for by their id. */
async function findRecipient(id: string): Promise<Recipient | null> {
  const hit = (await findPeople(id)).find((person) => person.id === id)
  return hit ? { id, name: hit.title, email: hit.detail } : null
}

/**
 * Announcements (BE-69): one lands in each person's Slashie thread in Messages,
 * with a push. It takes two steps, so nothing goes out by accident. Check
 * recipients is a dry run that counts them. The same button then sends, after a
 * question, but only while the form still says what was checked.
 */
export function AnnouncementComposer({
  to = '',
}: {
  /** User ids it is for, to start with. */
  to?: string
}) {
  // Kept, as one may look someone up before it is sent.
  const [values, keep, startOver] = useDraft(
    `announcement:${to}`,
    announcementFor(to),
  )
  const [showErrors, setShowErrors] = useState(false)
  /** What was wrong at the last press of the button. */
  const [problem, setProblem] = useState<FormProblem | null>(null)
  const [check, setCheck] = useState<RecipientCheck | null>(null)
  const [busy, setBusy] = useState<'check' | 'send' | null>(null)
  const [sent, setSent] = useState<string | null>(null)
  const [asks, setAsks] = useState(false)
  /** What the question is about. It is still read while the question leaves. */
  const [asked, setAsked] = useState({ title: '', count: 0 })
  const [picking, setPicking] = useState(false)
  const [pasting, setPasting] = useState(values.userIdsText !== '')
  /** Who was added or removed, for a screen reader. */
  const [said, setSaid] = useState('')
  /** The address as it was when its field was left: the preview loads that one. */
  const [address, setAddress] = useState(values.imageUrl)
  const [broken, setBroken] = useState<string | null>(null)
  const form = useRef<HTMLFormElement>(null)
  const foot = useRef<HTMLDivElement>(null)
  const adds = useRef<HTMLButtonElement>(null)
  const pressedAt = useRef(-Infinity)
  const id = useId()
  useProblemFocus(form, problem)

  const unnamed = values.people.find((person) => person.name === null)
  const { row: named } = useOpenRow({
    id: unnamed?.id ?? null,
    load: findRecipient,
  })
  const people = values.people.map((person) =>
    person.id === named?.id ? named : person,
  )

  const parsed = parseAnnouncement(values)
  const draft = parsed.ok ? parsed.draft : null
  const canSend = canSendAnnouncement(check, draft)
  const line = checkLine(check, draft)
  const sending = busy === 'send'
  const pasted = parseUserIds(values.userIdsText).length
  const picture =
    address === values.imageUrl && isHttpsUrl(address) ? address.trim() : null

  function errorOf(field: AnnouncementField): string | null {
    const wrong = showErrors && !parsed.ok ? parsed.errors[field] : undefined
    return wrong ?? (problem?.field === field ? problem.text : null)
  }

  function change(next: Partial<AnnouncementFormValues>) {
    keep(next)
    setSent(null)
    setProblem(null)
  }

  function remove(person: Recipient) {
    // Its own button goes away with it.
    adds.current?.focus()
    change({ people: values.people.filter((one) => one.id !== person.id) })
    setSaid(`${recipientWords(person, people)} removed.`)
  }

  function toggleCohort(key: AnnouncementCohortKey, on: boolean) {
    const others = values.cohortKeys.filter((one) => one !== key)
    change({ cohortKeys: on ? [...others, key] : others })
  }

  function refuse(found: FormProblem | null) {
    setProblem(found)
    if (found?.field === 'userIdsText') setPasting(true)
  }

  /** What came of it is said over the button, and can push that out of view. */
  function done() {
    flushSync(() => setBusy(null))
    foot.current?.scrollIntoView({ block: 'nearest' })
  }

  async function onCheck() {
    setSent(null)
    setAddress(values.imageUrl)
    if (!parsed.ok) {
      setShowErrors(true)
      refuse(firstProblem(parsed.errors))
      return
    }
    setBusy('check')
    setProblem(null)
    try {
      const payload = await runAnnouncement(parsed.draft, true)
      // A check must never be a send. Stop if the API says it was not a dry run.
      if (!payload.dryRun) {
        throw new Error(
          'The check came back as a real send. Stop and tell engineering.',
        )
      }
      setCheck({
        key: announcementKey(parsed.draft),
        recipientCount: payload.recipientCount,
        auditId: payload.audit.id,
      })
    } catch (err) {
      setCheck(null)
      refuse(announcementProblem(graphqlErrorMessage(err), values))
    } finally {
      done()
    }
  }

  async function onSend() {
    if (!draft || !canSend) return
    setBusy('send')
    setProblem(null)
    // Not kept from here on: someone who leaves now and comes back would take it
    // for one that was not sent.
    startOver(values)
    try {
      const payload = await runAnnouncement(draft, false)
      setSent(
        `Announcement sent to ${peopleCount(payload.recipientCount)}. Audit id ${payload.audit.id}`,
      )
      startOver(ANNOUNCEMENT_DEFAULTS)
      setShowErrors(false)
      setPasting(false)
      setCheck(null)
    } catch (err) {
      keep({})
      const message = graphqlErrorMessage(err)
      const answered = CombinedGraphQLErrors.is(err)
      if (answered && isRefusal(message)) {
        refuse(announcementProblem(message, values))
      } else {
        // It may have gone out, to some or to all of them. Ask for a new check
        // so a second send is a deliberate choice.
        setCheck(null)
        setProblem({ text: unsureSendMessage(message, answered), field: null })
      }
    } finally {
      done()
    }
  }

  /** One button for both steps. The second press of a double click does nothing. */
  function onPress(at: number) {
    const again = at - pressedAt.current < DOUBLE_PRESS_MS
    pressedAt.current = at
    if (busy || again) return
    if (!canSend || !check) return void onCheck()
    setAsked({ title: values.title.trim(), count: check.recipientCount })
    setAsks(true)
  }

  const audienceError = errorOf('audience')
  return (
    <section className="stack">
      <Header title="Announcements">
        <p>
          It lands in each person&apos;s Slashie thread in Messages, with a
          push. Pick people, a cohort, or both, check the recipient count, then
          send. Nothing here reaches everyone.
        </p>
      </Header>

      <div className="record">
        <div className="record-main">
          <form
            ref={form}
            className="card compose"
            aria-label="Announcement"
            noValidate
            onSubmit={(event) => {
              event.preventDefault()
              onPress(event.timeStamp)
            }}
          >
            <fieldset className="fieldset" disabled={sending}>
              <legend>People</legend>
              <ul className="tokens">
                {people.map((person) => {
                  const name = recipientWords(person, people)
                  return (
                    <li key={person.id} className="token">
                      <span>{name}</span>
                      <button
                        type="button"
                        aria-label={`Remove ${name}`}
                        onClick={() => remove(person)}
                      >
                        <X size={16} aria-hidden />
                      </button>
                    </li>
                  )
                })}
                <li>
                  <button
                    ref={adds}
                    type="button"
                    name="audience"
                    className="chip"
                    aria-haspopup="dialog"
                    aria-describedby={audienceError ? `${id}-audience` : undefined}
                    onClick={() => setPicking(true)}
                  >
                    <Plus size={16} aria-hidden />
                    Add a person
                  </button>
                </li>
              </ul>
              <p className="visually-hidden" role="status">
                {said}
              </p>
              <details
                className="disclosure"
                open={pasting}
                onToggle={(event) => setPasting(event.currentTarget.open)}
              >
                <summary>
                  Paste user ids
                  {pasted > 0 && !pasting ? (
                    <span className="meta">{countWords(pasted, 'id')} in it</span>
                  ) : null}
                </summary>
                <FormField
                  label="User ids"
                  hint={`One per line, or separated by commas. Up to ${ANNOUNCEMENT_USER_IDS_MAX}.`}
                  error={errorOf('userIdsText')}
                >
                  {(ties) => (
                    <textarea
                      {...ties}
                      name="userIdsText"
                      className="textarea mono"
                      rows={3}
                      autoCapitalize="none"
                      autoComplete="off"
                      spellCheck={false}
                      value={values.userIdsText}
                      onChange={(event) =>
                        change({ userIdsText: event.target.value })
                      }
                    />
                  )}
                </FormField>
              </details>
            </fieldset>

            <fieldset className="fieldset" disabled={sending}>
              <legend>Cohorts</legend>
              {ANNOUNCEMENT_COHORTS.map((cohort) => (
                <label key={cohort.key} className="check">
                  <input
                    type="checkbox"
                    checked={values.cohortKeys.includes(cohort.key)}
                    onChange={(event) =>
                      toggleCohort(cohort.key, event.target.checked)
                    }
                  />
                  {cohort.label}
                </label>
              ))}
              {audienceError ? (
                <p id={`${id}-audience`} className="field-error" role="alert">
                  {audienceError}
                </p>
              ) : null}
            </fieldset>

            <TextField
              name="title"
              label="Title"
              value={values.title}
              maxLength={ANNOUNCEMENT_TITLE_MAX}
              autoComplete="off"
              disabled={sending}
              error={errorOf('title')}
              onChange={(title) => change({ title })}
            />

            <FormField
              label="Message"
              hint={`${values.body.trim().length} of ${ANNOUNCEMENT_BODY_MAX}`}
              error={errorOf('body')}
            >
              {(ties) => (
                <textarea
                  {...ties}
                  name="body"
                  className="textarea"
                  rows={4}
                  maxLength={ANNOUNCEMENT_BODY_MAX}
                  disabled={sending}
                  value={values.body}
                  onChange={(event) => change({ body: event.target.value })}
                />
              )}
            </FormField>

            <TextField
              type="url"
              name="imageUrl"
              label="Picture address (optional)"
              hint="Shown on the announcement card in Messages. Must start with https://."
              placeholder="https://"
              value={values.imageUrl}
              autoComplete="off"
              disabled={sending}
              error={
                errorOf('imageUrl') ??
                (picture && picture === broken
                  ? 'This picture could not be loaded here. Check its address.'
                  : null)
              }
              onBlur={() => setAddress(values.imageUrl)}
              onChange={(imageUrl) => change({ imageUrl })}
            />

            <div ref={foot} className="compose-foot">
              <div role="status">
                {sent ? (
                  <FootLine tone="ok" icon={CircleCheck}>
                    {sent}
                  </FootLine>
                ) : line ? (
                  <FootLine
                    tone={line.tone}
                    icon={line.tone === 'ok' ? Users : TriangleAlert}
                  >
                    <strong>{line.text}</strong>{' '}
                    {line.auditId ? (
                      <span className="meta">Audit id {line.auditId}</span>
                    ) : null}
                  </FootLine>
                ) : null}
              </div>
              <div role="alert">
                {problem && !problem.field ? (
                  <FootLine tone="bad" icon={TriangleAlert}>
                    {problem.text}
                  </FootLine>
                ) : null}
              </div>
              <div className="compose-go">
                <button
                  type="submit"
                  className="btn btn-primary"
                  aria-disabled={busy !== null}
                  aria-haspopup={canSend ? 'dialog' : undefined}
                >
                  {busy === 'check'
                    ? 'Checking…'
                    : sending
                      ? 'Sending…'
                      : canSend && check
                        ? `Send to ${peopleCount(check.recipientCount)}`
                        : 'Check recipients'}
                </button>
                {sent ? null : (
                  <span className="meta">
                    {canSend
                      ? 'You are asked once more before it goes.'
                      : 'It counts them first, and sends nothing yet.'}
                  </span>
                )}
              </div>
            </div>
          </form>
        </div>
        <div className="record-beside">
          <AnnouncementPreview
            title={values.title}
            body={values.body}
            picture={picture === broken ? null : picture}
            onBroken={setBroken}
          />
        </div>
      </div>

      <PersonPicker
        open={picking}
        label="Add a person"
        picked={values.people.map((person) => person.id)}
        onPick={(hit) => {
          if (!hit.id) return
          const person = { id: hit.id, name: hit.title, email: hit.detail }
          change({ people: [...values.people, person] })
          setSaid(`${hit.title} added.`)
        }}
        onClose={() => setPicking(false)}
      />
      <Question
        open={asks}
        about={asked.title}
        text={sendQuestion(asked.count)}
        yes={`Send to ${peopleCount(asked.count)}`}
        onYes={() => void onSend()}
        onClose={() => setAsks(false)}
      />
    </section>
  )
}

function FootLine({
  tone,
  icon: Icon,
  children,
}: {
  tone: 'ok' | 'warn' | 'bad'
  icon: LucideIcon
  children: ReactNode
}) {
  return (
    <p className={`compose-line is-${tone}`}>
      <Icon size={16} aria-hidden />
      <span>{children}</span>
    </p>
  )
}
