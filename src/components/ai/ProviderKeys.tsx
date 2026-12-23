'use client'

import Link from 'next/link'
import { useEffect, useId, useState, type FormEvent, type ReactNode } from 'react'

import { useAgent, useAgentState } from '@/lib/ai/agent'
import { ModelField } from '@/components/ai/ModelField'
import { ConfirmAction } from '@/components/ConfirmAction'
import { Header } from '@/components/Header'
import { AGENT_PATH } from '@/lib/ai/context'
import {
  deleteLlmKeyQuestion,
  LLM_KEY_LABEL_MAX,
  llmKeyErrorMessage,
  llmKeyFacts,
  PROVIDER_SEES,
  type LlmKey,
} from '@/lib/ai/llmKeys'
import {
  addLlmKey,
  deleteLlmKey,
  replaceLlmKey,
  updateLlmKey,
} from '@/lib/ai/llmKeysApi'
import { PROVIDER_LABELS, PROVIDERS } from '@/lib/ai/providers'
import { useKeptFocus } from '@/lib/useKeptFocus'

/** What is open under a key. */
type Panel = 'edit' | 'replace'

/**
 * Provider keys (BE-174): the admins' own keys for AI providers, which the
 * panel's Ask AI runs on. The API stores them encrypted and never sends one
 * back, so there is nothing here that could show a key.
 */
export function ProviderKeys() {
  const session = useAgent()
  const { keys, keysError } = useAgentState()
  const [open, setOpen] = useState<{ id: string; panel: Panel } | null>(null)
  // A deleted key takes its buttons with it.
  const list = useKeptFocus<HTMLUListElement>()

  useEffect(() => {
    void session.loadKeys()
  }, [session])

  return (
    <section className="stack">
      <Header
        title="Provider keys"
        back={{ href: AGENT_PATH, label: 'Ask AI' }}
      >
        <p>
          Ask AI runs on your own keys from AI providers. Keep as many as you
          like and switch between them in any chat. Every Slashie admin can use
          them. A key is stored encrypted and is never shown again.
        </p>
        <p>{PROVIDER_SEES}</p>
        <p>
          These are not the{' '}
          <Link href="/ai-keys" className="table-link">
            AI keys
          </Link>
          , which let an assistant outside this panel use it.
        </p>
      </Header>

      <AddKey
        onAdded={async (id) => {
          await session.loadKeys()
          // Next step: its default model, picked from the provider's own list.
          setOpen({ id, panel: 'edit' })
        }}
      />

      {keysError ? (
        <p className="banner banner-error" role="alert">
          {keysError}
        </p>
      ) : null}
      {keys?.length === 0 ? (
        <p className="muted empty-state">
          No provider keys yet. Add one above and the agent is ready.
        </p>
      ) : null}
      {!keys && !keysError ? <p className="muted">Loading keys…</p> : null}
      <ul ref={list} className="list" tabIndex={-1}>
        {keys?.map((key) => (
          <KeyCard
            key={key.id}
            row={key}
            panel={open?.id === key.id ? open.panel : null}
            onPanel={(panel) => setOpen(panel && { id: key.id, panel })}
          />
        ))}
      </ul>
    </section>
  )
}

/** One change at a time, with what went wrong in words. */
function useAction() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function run(action: () => Promise<void>) {
    setBusy(true)
    setError(null)
    try {
      await action()
    } catch (failure) {
      setError(llmKeyErrorMessage(failure))
    } finally {
      setBusy(false)
    }
  }

  return { busy, error, run }
}

function AddKey({ onAdded }: { onAdded: (id: string) => Promise<void> }) {
  const [provider, setProvider] = useState(PROVIDERS[0])
  const [label, setLabel] = useState('')
  const [key, setKey] = useState('')
  const { busy, error, run } = useAction()
  const id = useId()

  function add(event: FormEvent) {
    event.preventDefault()
    void run(async () => {
      const added = await addLlmKey({ provider, label: label.trim(), key: key.trim() })
      setLabel('')
      setKey('')
      await onAdded(added)
    })
  }

  return (
    <form className="section" noValidate onSubmit={add}>
      <h2>Add a key</h2>
      <div className="search-row">
        <div className="field">
          <label htmlFor={`${id}-provider`}>Provider</label>
          <select
            id={`${id}-provider`}
            className="input"
            value={provider}
            onChange={(event) => setProvider(event.target.value as typeof provider)}
          >
            {PROVIDERS.map((one) => (
              <option key={one} value={one}>
                {PROVIDER_LABELS[one]}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor={`${id}-label`}>Label</label>
          <input
            id={`${id}-label`}
            className="input"
            value={label}
            placeholder="Main account"
            maxLength={LLM_KEY_LABEL_MAX}
            autoComplete="off"
            onChange={(event) => setLabel(event.target.value)}
          />
        </div>
        <SecretField id={`${id}-key`} label="Key" value={key} onChange={setKey} />
        <button
          type="submit"
          className="btn btn-primary"
          disabled={busy || !canAdd(label, key)}
        >
          {busy ? 'Adding…' : 'Add key'}
        </button>
      </div>
      <ErrorLine error={error} />
    </form>
  )
}

function canAdd(label: string, key: string): boolean {
  return label.trim() !== '' && key.trim() !== ''
}

function KeyCard({
  row,
  panel,
  onPanel,
}: {
  row: LlmKey
  panel: Panel | null
  onPanel: (panel: Panel | null) => void
}) {
  const session = useAgent()
  const { busy, error, run } = useAction()

  function change(action: () => Promise<void>) {
    void run(async () => {
      await action()
      await session.loadKeys()
      onPanel(null)
    })
  }

  return (
    <li className="section">
      <div className="card-top">
        <h2>{row.label}</h2>
        {row.isDefault ? <span className="pill pill-ok">Default</span> : null}
      </div>
      <dl className="kv">
        <div>
          <dt>Provider</dt>
          <dd>{PROVIDER_LABELS[row.provider]}</dd>
        </div>
        <div>
          <dt>Key</dt>
          <dd className="mono">…{row.last4}</dd>
        </div>
        <div>
          <dt>Default model</dt>
          <dd>{row.defaultModel ?? 'None. Pick one in each chat'}</dd>
        </div>
      </dl>
      <p className="meta">{llmKeyFacts(row).join('. ')}.</p>

      {panel === 'edit' ? (
        <EditKey
          row={row}
          busy={busy}
          onCancel={() => onPanel(null)}
          onSave={(input) => change(() => updateLlmKey(row.id, input))}
        />
      ) : null}
      {panel === 'replace' ? (
        <ReplaceKey
          busy={busy}
          onCancel={() => onPanel(null)}
          onSave={(key) =>
            change(async () => {
              await replaceLlmKey(row.id, key)
              session.forgetModels(row.id)
            })
          }
        />
      ) : null}
      <ErrorLine error={error} />

      {panel === null ? (
        <div className="confirm-actions">
          <button type="button" className="btn" disabled={busy} onClick={() => onPanel('edit')}>
            Edit
          </button>
          <button
            type="button"
            className="btn"
            disabled={busy}
            onClick={() => onPanel('replace')}
          >
            Replace key
          </button>
          {row.isDefault ? null : (
            <button
              type="button"
              className="btn"
              disabled={busy}
              onClick={() => change(() => updateLlmKey(row.id, { isDefault: true }))}
            >
              Make default
            </button>
          )}
          <ConfirmAction
            label="Delete"
            busyLabel="Working…"
            about={row.label}
            confirmLabel="Delete key"
            confirmText={deleteLlmKeyQuestion(row)}
            busy={busy}
            danger
            onConfirm={() => change(() => deleteLlmKey(row.id))}
          />
        </div>
      ) : null}
    </li>
  )
}

function EditKey({
  row,
  busy,
  onCancel,
  onSave,
}: {
  row: LlmKey
  busy: boolean
  onCancel: () => void
  onSave: (input: { label: string; defaultModel: string | null }) => void
}) {
  const session = useAgent()
  const { models } = useAgentState()
  const [label, setLabel] = useState(row.label)
  const [model, setModel] = useState(row.defaultModel ?? '')
  const id = useId()

  useEffect(() => {
    void session.loadModels(row.id)
  }, [row.id, session])

  return (
    <PanelForm
      busy={busy}
      canSave={label.trim() !== ''}
      onCancel={onCancel}
      onSave={() => onSave({ label: label.trim(), defaultModel: model || null })}
    >
      <div className="field">
        <label htmlFor={id}>Label</label>
        <input
          id={id}
          className="input"
          value={label}
          maxLength={LLM_KEY_LABEL_MAX}
          autoComplete="off"
          onChange={(event) => setLabel(event.target.value)}
        />
      </div>
      <ModelField
        label="Default model"
        value={model}
        list={models[row.id]}
        emptyLabel="None. Pick one in each chat"
        onChange={setModel}
        onRetry={() => void session.loadModels(row.id)}
      />
    </PanelForm>
  )
}

function ReplaceKey({
  busy,
  onCancel,
  onSave,
}: {
  busy: boolean
  onCancel: () => void
  onSave: (key: string) => void
}) {
  const [key, setKey] = useState('')
  const id = useId()
  return (
    <PanelForm
      busy={busy}
      canSave={key.trim() !== ''}
      onCancel={onCancel}
      onSave={() => onSave(key.trim())}
    >
      <SecretField
        id={id}
        label="New key"
        hint="The agent uses it from now on. Delete the old one at the provider."
        value={key}
        onChange={setKey}
      />
    </PanelForm>
  )
}

function PanelForm({
  busy,
  canSave,
  onCancel,
  onSave,
  children,
}: {
  busy: boolean
  canSave: boolean
  onCancel: () => void
  onSave: () => void
  children: ReactNode
}) {
  return (
    <form
      className="provider-key-panel"
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        if (canSave && !busy) onSave()
      }}
    >
      <div className="search-row">{children}</div>
      <div className="confirm-actions">
        <button type="submit" className="btn btn-primary" disabled={busy || !canSave}>
          {busy ? 'Saving…' : 'Save'}
        </button>
        <button type="button" className="btn btn-ghost" disabled={busy} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  )
}

/** A key on its way in. Dots only, and no browser or password manager keeps it. */
function SecretField({
  id,
  label,
  hint,
  value,
  onChange,
}: {
  id: string
  label: string
  hint?: string
  value: string
  onChange: (value: string) => void
}) {
  const hintId = `${id}-hint`
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="password"
        className="input"
        value={value}
        placeholder="Paste the key"
        autoComplete="off"
        spellCheck={false}
        data-1p-ignore
        data-lpignore="true"
        aria-describedby={hint ? hintId : undefined}
        onChange={(event) => onChange(event.target.value)}
      />
      {hint ? (
        <p id={hintId} className="field-hint">
          {hint}
        </p>
      ) : null}
    </div>
  )
}

function ErrorLine({ error }: { error: string | null }) {
  return error ? (
    <p className="banner banner-error" role="alert">
      {error}
    </p>
  ) : null
}
