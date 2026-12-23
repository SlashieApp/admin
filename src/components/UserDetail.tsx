'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'

import { AccountPills } from '@/components/AccountPills'
import { ActionResult, type Result } from '@/components/ActionResult'
import { AnalyseWithAi } from '@/components/ai/AnalyseWithAi'
import { ConfirmAction } from '@/components/ConfirmAction'
import { Header } from '@/components/Header'
import { PostHogAnalytics } from '@/components/PostHogAnalytics'
import { useOpened } from '@/components/QuickSearch'
import { WorkerRightToWork } from '@/components/WorkerRightToWork'
import { WorkerUnlimited } from '@/components/WorkerUnlimited'
import {
  AdminSetUserDisabled,
  AdminUpdateUser,
  AdminUserDetail,
} from '@/graphql/operations'
import { deletionNotice } from '@/lib/accountDeletion'
import { useAgentChanges } from '@/lib/ai/agent'
import { analyseWorkerApplication } from '@/lib/ai/questions'
import { apolloClient } from '@/lib/apollo'
import { displayName, formatWhen, inWords } from '@/lib/dossier'
import { graphqlErrorMessage } from '@/lib/graphqlErrors'
import { personHit } from '@/lib/quickSearch'
import { userDisabledConfirm, userDisabledResult } from '@/lib/suspension'
import { taskStatusLabel } from '@/lib/taskList'
import { useFormValues } from '@/lib/useFormValues'
import { usePageTitle } from '@/lib/usePageTitle'
import {
  buildAdminUpdateUserInput,
  isWorkerUser,
  userToFormValues,
  type UserEditFormValues,
} from '@/lib/userInput'
import type {
  AdminSetUserDisabledMutation,
  AdminUpdateUserMutation,
  AdminUserDetailQuery,
} from '@codegen/schema'

const BACK = { href: '/users', label: 'People' }

type UserRow = AdminUserDetailQuery['adminUsers']['items'][number]

export function UserDetail({ userId }: { userId: string }) {
  const [user, setUser] = useState<UserRow | null>(null)
  const { values, setValues, onLoaded, onSaved } =
    useFormValues<UserEditFormValues>()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [toggling, setToggling] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState<Result | null>(null)
  const [toggled, setToggled] = useState<Result | null>(null)
  // Bumped after a change the page can't patch in place (the worker's plan).
  const [reloadKey, setReloadKey] = useState(0)
  // The AI agent can change this person too, from the drawer beside the page.
  const agentChanges = useAgentChanges()

  useEffect(() => {
    let cancelled = false
    async function load() {
      setError(null)
      try {
        const result = await apolloClient.query<AdminUserDetailQuery>({
          query: AdminUserDetail,
          variables: { id: userId },
          fetchPolicy: 'network-only',
        })
        const next = result.data?.adminUsers.items[0]
        if (cancelled || !next) return
        setUser(next)
        onLoaded(userToFormValues(next))
      } catch (err) {
        if (!cancelled) setError(graphqlErrorMessage(err))
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [userId, reloadKey, agentChanges, onLoaded])

  function patch<K extends keyof UserEditFormValues>(
    key: K,
    value: UserEditFormValues[K],
  ) {
    setValues((current) => (current ? { ...current, [key]: value } : current))
    setSaved(null)
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault()
    if (!values || saving) return
    setSaving(true)
    setSaved(null)
    try {
      const result = await apolloClient.mutate<AdminUpdateUserMutation>({
        mutation: AdminUpdateUser,
        variables: {
          id: userId,
          input: buildAdminUpdateUserInput(values),
        },
      })
      const updated = result.data?.adminUpdateUser
      if (!updated) throw new Error('The API did not send the person back.')
      // These mutations don't read the worker's plan; keep the loaded one.
      setUser((current) => current && { ...current, ...updated, worker: current.worker })
      onSaved(userToFormValues(updated))
      setSaved({ tone: 'ok', text: 'Saved.' })
    } catch (err) {
      setSaved({ tone: 'error', text: graphqlErrorMessage(err) })
    } finally {
      setSaving(false)
    }
  }

  async function onToggleDisabled() {
    if (!user) return
    const nextDisabled = !user.disabled
    setToggling(true)
    setToggled(null)
    try {
      const result = await apolloClient.mutate<AdminSetUserDisabledMutation>({
        mutation: AdminSetUserDisabled,
        variables: { id: userId, disabled: nextDisabled },
      })
      const updated = result.data?.adminSetUserDisabled
      if (!updated) throw new Error('The API did not send the person back.')
      // These mutations don't read the worker's plan; keep the loaded one.
      setUser((current) => current && { ...current, ...updated, worker: current.worker })
      setToggled({ tone: 'ok', text: userDisabledResult(nextDisabled) })
    } catch (err) {
      setToggled({ tone: 'error', text: graphqlErrorMessage(err) })
    } finally {
      setToggling(false)
    }
  }

  usePageTitle(user && displayName(user))
  useOpened(user && personHit(user))

  if (!user || !values || error) {
    return (
      <section className="stack">
        <Header title="Person" back={BACK} />
        {error ? (
          <p className="banner banner-error" role="alert">
            {error}
          </p>
        ) : (
          <p className="muted">
            {loading ? 'Loading person…' : 'Person not found.'}
          </p>
        )}
      </section>
    )
  }

  const worker = user.worker
  const posted = user.tasksPosted
  const leaving = deletionNotice(user.deletionScheduledFor)

  return (
    <section className="stack">
      <Header title={displayName(user)} back={BACK}>
        <p className="mono">{userId}</p>
      </Header>

      {isWorkerUser(user) ? (
        <div className="worker-line">
          <p>
            <span className="pill pill-ok">Worker</span>
            <span className="muted"> This person is set up as a worker.</span>
          </p>
          <AnalyseWithAi
            question={analyseWorkerApplication({ id: userId, name: displayName(user) })}
          >
            Analyse worker application
          </AnalyseWithAi>
        </div>
      ) : (
        <p>
          <span className="pill">Not a worker</span>
          <span className="muted">
            {' '}
            This person has not set up as a worker.
          </span>
        </p>
      )}

      {leaving ? <p className="banner banner-warn">{leaving}</p> : null}
      {user.disabled ? (
        <p className="banner banner-error">This account is disabled.</p>
      ) : null}

      <div className="layout-split">
        <div className="stack">
          <article className="section">
            <h2>Profile</h2>
            <dl className="kv">
              <div>
                <dt>Email</dt>
                <dd>{user.email}</dd>
              </div>
              <div>
                <dt>Email verified</dt>
                <dd>{user.emailVerified ? 'yes' : 'no'}</dd>
              </div>
              <div>
                <dt>Phone verified</dt>
                <dd>
                  {user.phoneVerified == null
                    ? '—'
                    : user.phoneVerified
                      ? 'yes'
                      : 'no'}
                </dd>
              </div>
              <div>
                <dt>Created</dt>
                <dd>{formatWhen(user.createdAt)}</dd>
              </div>
              <div>
                <dt>Contact</dt>
                <dd>{user.profile?.contactNumber || '—'}</dd>
              </div>
              <div>
                <dt>Account</dt>
                <dd>
                  <AccountPills user={user} />
                </dd>
              </div>
            </dl>
          </article>

          <article className="section">
            <h2>Worker</h2>
            {worker ? (
              <>
                <p className="meta mono">Worker id {worker.id}</p>
                <dl className="kv">
                  <div>
                    <dt>Legal name</dt>
                    <dd>{worker.legalName || '—'}</dd>
                  </div>
                  <div>
                    <dt>Category</dt>
                    <dd>{worker.primaryCategory || '—'}</dd>
                  </div>
                  <div>
                    <dt>Verified</dt>
                    <dd>{worker.isVerified ? 'yes' : 'no'}</dd>
                  </div>
                  <div>
                    <dt>Identity</dt>
                    <dd>{inWords(worker.identityVerification) || '—'}</dd>
                  </div>
                  <div>
                    <dt>Experience</dt>
                    <dd>
                      {worker.yearsExperience != null
                        ? `${worker.yearsExperience} years`
                        : '—'}
                    </dd>
                  </div>
                  <div>
                    <dt>Area</dt>
                    <dd>{worker.serviceAreaLabel || '—'}</dd>
                  </div>
                  <div>
                    <dt>Rating</dt>
                    <dd>
                      {worker.ratingSummary
                        ? `${worker.ratingSummary.average ?? '—'} (${worker.ratingSummary.count})`
                        : '—'}
                    </dd>
                  </div>
                  <div>
                    <dt>Member since</dt>
                    <dd>{formatWhen(worker.memberSince)}</dd>
                  </div>
                </dl>
                {worker.tagline ? <p>{worker.tagline}</p> : null}
                {worker.bio ? <p className="muted">{worker.bio}</p> : null}
                {worker.skills?.length ? (
                  <p className="meta">Skills: {worker.skills.join(', ')}</p>
                ) : null}
                <WorkerRightToWork
                  userId={userId}
                  worker={worker}
                  dateOfBirth={user.profile?.dateOfBirth}
                  onChanged={() => setReloadKey((key) => key + 1)}
                />
                <WorkerUnlimited
                  userId={userId}
                  worker={worker}
                  onChanged={() => setReloadKey((key) => key + 1)}
                />
              </>
            ) : (
              <p className="muted">This user is not a worker.</p>
            )}
          </article>

          <article className="section">
            <h2>Tasks posted</h2>
            {posted.length === 0 ? (
              <p className="muted">No tasks yet.</p>
            ) : (
              <ul className="rows">
                {posted.map((task) => (
                  <li key={task.id}>
                    <Link href={`/tasks/${task.id}`} className="row-link">
                      <div className="card-top">
                        <strong>{task.title}</strong>
                        <span className="pill">
                          {taskStatusLabel(task.status)}
                        </span>
                      </div>
                      <p className="meta">{task.categories.join(', ')}</p>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </article>
        </div>

        <form className="section form" onSubmit={(e) => void onSubmit(e)}>
          <h2>Edit</h2>
          <label className="field">
            Name
            <input
              className="input"
              value={values.name}
              onChange={(e) => patch('name', e.target.value)}
            />
          </label>
          <label className="field">
            Contact number
            <input
              className="input"
              value={values.contactNumber}
              onChange={(e) => patch('contactNumber', e.target.value)}
            />
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={values.emailVerified}
              onChange={(e) => patch('emailVerified', e.target.checked)}
            />
            Email verified
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={values.phoneVerified}
              onChange={(e) => patch('phoneVerified', e.target.checked)}
            />
            Phone verified
          </label>
          <div className="confirm-actions">
            <button
              className="btn btn-primary"
              type="submit"
              aria-disabled={saving}
            >
              {saving ? 'Saving…' : 'Save user'}
            </button>
            <ActionResult result={saved} />
          </div>
          <div className="confirm-actions sub-section">
            <ConfirmAction
              danger
              label={user.disabled ? 'Re-enable user' : 'Disable user'}
              about={displayName(user)}
              confirmText={userDisabledConfirm(!user.disabled)}
              busy={toggling}
              onConfirm={() => void onToggleDisabled()}
            />
            <ActionResult result={toggled} />
          </div>
        </form>
      </div>

      <PostHogAnalytics kind="user" userId={userId} email={user.email} />
    </section>
  )
}
