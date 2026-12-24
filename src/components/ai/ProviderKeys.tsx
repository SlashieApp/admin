'use client'

import { Ban, Check, KeyRound, Pencil } from 'lucide-react'
import { useEffect, useState } from 'react'

import type { MenuAction } from '@/components/ActionMenu'
import { ModelField } from '@/components/ai/ModelField'
import { Card } from '@/components/Card'
import { Question } from '@/components/ConfirmAction'
import { FormField, TextField } from '@/components/FormField'
import { KeyList, KeyRow } from '@/components/KeyList'
import { MoreMenu } from '@/components/MoreMenu'
import { RecordPart } from '@/components/RecordPart'
import { SideSheet } from '@/components/SideSheet'
import { useAgent, useAgentState } from '@/lib/ai/agent'
import {
  deleteLlmKeyQuestion,
  LLM_KEY_LABEL_MAX,
  llmKeyAddedLine,
  llmKeyErrorMessage,
  llmKeyGap,
  llmKeyName,
  llmKeyProblem,
  llmKeyUseLine,
  newLlmKeyProblem,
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
import { useSheetValues } from '@/lib/useFormValues'
import type { Say } from '@/lib/useStatusChange'

/** What is open for one key. The key stays to be read while that slides away. */
type Doing = {
  what: 'model' | 'edit' | 'replace' | 'delete'
  key: LlmKey
  open: boolean
}

/**
 * Provider keys (BE-174): Slashie's own keys for AI providers, which the
 * panel's Ask AI runs on. The API stores them encrypted and never sends one
 * back, so there is nothing here that could show a key.
 */
export function ProviderKeys({
  adds,
  onAddClose,
  say,
}: {
  /** The form for a new key is open. */
  adds: boolean
  onAddClose: () => void
  say: Say
}) {
  const session = useAgent()
  const { keys, keysError } = useAgentState()
  const [doing, setDoing] = useState<Doing | null>(null)
  /** What is being done to a key from its menu, in words for its row. */
  const [busy, setBusy] = useState<{ id: string; words: string } | null>(null)
  const [trying, setTrying] = useState(false)

  useEffect(() => {
    void session.loadKeys()
  }, [session])

  const start = (what: Doing['what'], key: LlmKey) =>
    setDoing({ what, key, open: true })
  const close = () => setDoing((now) => now && { ...now, open: false })

  /** The form that is open saved something. */
  function saved(text: string) {
    close()
    say({ tone: 'ok', text })
    void session.loadKeys()
  }

  /** From the menu, with no form. */
  async function change(
    { id }: LlmKey,
    act: () => Promise<void>,
    words: { doing: string; done: string; failed: string },
  ) {
    if (busy) return
    setBusy({ id, words: words.doing })
    try {
      await act()
      say({ tone: 'ok', text: words.done })
    } catch (err) {
      say({
        tone: 'error',
        text: `${words.failed} ${llmKeyErrorMessage(err)}`,
      })
    } finally {
      // Also after a failure: only the answer can have got lost.
      await session.loadKeys()
      setBusy(null)
    }
  }

  function menu(key: LlmKey): MenuAction[] {
    const makeDefault: MenuAction = {
      label: 'Make default',
      icon: Check,
      onChoose: () =>
        void change(key, () => updateLlmKey(key.id, { isDefault: true }), {
          doing: 'Making it the default…',
          done: 'Default key changed.',
          failed: 'Could not change the default key.',
        }),
    }
    return [
      { label: 'Edit', icon: Pencil, onChoose: () => start('edit', key) },
      {
        label: 'Replace key',
        icon: KeyRound,
        onChoose: () => start('replace', key),
      },
      ...(key.isDefault ? [] : [makeDefault]),
      {
        label: 'Delete',
        icon: Ban,
        apart: true,
        danger: true,
        onChoose: () => start('delete', key),
      },
    ]
  }

  return (
    <div className="record">
      <RecordPart className="record-main">
        <KeyList
          label="Provider keys"
          keys={keys}
          error={keysError}
          busy={trying}
          onRetry={() => {
            setTrying(true)
            void session.loadKeys().then(() => setTrying(false))
          }}
          none="No provider keys yet. Add one, and Ask AI is ready."
        >
          {(key) => (
            <KeyRow
              name={key.label}
              last4={key.last4}
              mark={
                key.isDefault ? (
                  <span className="pill pill-ok">Default</span>
                ) : null
              }
              added={llmKeyAddedLine(key)}
              used={busy?.id === key.id ? busy.words : llmKeyUseLine(key)}
            >
              <MoreMenu label={`More for ${key.label}`} actions={menu(key)} />
            </KeyRow>
          )}
        </KeyList>
      </RecordPart>

      <RecordPart className="record-beside">
        <Card title="What these keys are for">
          <p className="card-say">
            Ask AI runs on Slashie’s own keys from AI providers. Every admin can
            use them. Keep as many as you like, and switch between them in any
            chat. A key is stored encrypted and is never shown again.
          </p>
          <p className="card-say">{PROVIDER_SEES}</p>
        </Card>
      </RecordPart>

      <AddSheet
        open={adds}
        onClose={onAddClose}
        onAdded={(key) => {
          onAddClose()
          // Next is its default model, from the provider's own list.
          start('model', key)
          void session.loadKeys()
        }}
        onFailed={() => void session.loadKeys()}
      />
      {doing ? (
        <>
          <EditSheet
            open={doing.open && ['model', 'edit'].includes(doing.what)}
            row={doing.key}
            isNew={doing.what === 'model'}
            onClose={close}
            onSaved={() => saved('Saved.')}
          />
          <ReplaceSheet
            open={doing.open && doing.what === 'replace'}
            row={doing.key}
            onClose={close}
            onReplaced={() => {
              session.forgetModels(doing.key.id)
              saved('Key replaced.')
            }}
          />
          <Question
            open={doing.open && doing.what === 'delete'}
            about={doing.key.label}
            text={deleteLlmKeyQuestion(doing.key, (keys?.length ?? 1) - 1)}
            yes="Delete key"
            danger
            onYes={() =>
              void change(doing.key, () => deleteLlmKey(doing.key.id), {
                doing: 'Deleting…',
                done: `“${doing.key.label}” deleted.`,
                failed: `Could not delete “${doing.key.label}”.`,
              })
            }
            onClose={close}
          />
        </>
      ) : null}
    </div>
  )
}

const NEW_KEY = { provider: PROVIDERS[0], label: '', key: '' }

function AddSheet({
  open,
  onClose,
  onAdded,
  onFailed,
}: {
  open: boolean
  onClose: () => void
  onAdded: (key: LlmKey) => void
  onFailed: () => void
}) {
  const { values, change, isDirty, problem, fail } = useSheetValues(
    open,
    NEW_KEY,
  )
  const [adding, setAdding] = useState(false)
  const errorAt = (field: string) =>
    problem?.field === field ? problem.text : null

  async function add() {
    const gap = llmKeyGap(values)
    if (gap) return fail(gap.text, gap.field)
    setAdding(true)
    try {
      const added = await addLlmKey({
        provider: values.provider,
        label: values.label.trim(),
        key: values.key.trim(),
      })
      // It is not kept anywhere on this page.
      change({ key: '' })
      onAdded(added)
    } catch (err) {
      const { text, field } = newLlmKeyProblem(err)
      fail(text, field)
      onFailed()
    } finally {
      setAdding(false)
    }
  }

  return (
    <SideSheet
      open={open}
      title="Add a provider key"
      isDirty={isDirty}
      busy={adding}
      action="Add key"
      doing="Adding…"
      problem={problem}
      onSubmit={() => void add()}
      onClose={() => {
        change({ key: '' })
        onClose()
      }}
    >
      <FormField label="Provider">
        {(ties) => (
          <select
            {...ties}
            name="provider"
            className="input"
            value={values.provider}
            onChange={(event) =>
              change({ provider: event.target.value as LlmKey['provider'] })
            }
          >
            {PROVIDERS.map((provider) => (
              <option key={provider} value={provider}>
                {PROVIDER_LABELS[provider]}
              </option>
            ))}
          </select>
        )}
      </FormField>
      <TextField
        name="label"
        label="Label"
        placeholder="Main account"
        maxLength={LLM_KEY_LABEL_MAX}
        autoComplete="off"
        value={values.label}
        error={errorAt('label')}
        onChange={(label) => change({ label })}
      />
      <SecretField
        label="Key"
        hint="It is stored encrypted, and never shown again."
        value={values.key}
        error={errorAt('key')}
        onChange={(key) => change({ key })}
      />
      <p className="field-hint">{PROVIDER_SEES}</p>
    </SideSheet>
  )
}

/** A key's label and default model. For a new key only the model is left to do. */
function EditSheet({
  open,
  row,
  isNew,
  onClose,
  onSaved,
}: {
  open: boolean
  row: LlmKey
  isNew: boolean
  onClose: () => void
  onSaved: () => void
}) {
  const session = useAgent()
  const { models } = useAgentState()
  const kept = { label: row.label, model: row.defaultModel ?? '' }
  const { values, change, isDirty, problem, fail } = useSheetValues(open, kept)
  const [saving, setSaving] = useState(false)
  const { id } = row

  useEffect(() => {
    if (open) void session.loadModels(id)
  }, [open, id, session])

  async function save() {
    if (!isDirty) return onClose()
    const gap = llmKeyGap({ label: values.label })
    if (gap) return fail(gap.text, gap.field)
    setSaving(true)
    try {
      // Only what was changed: another admin may have changed the rest.
      await updateLlmKey(id, {
        label: values.label === kept.label ? undefined : values.label.trim(),
        defaultModel:
          values.model === kept.model ? undefined : values.model || null,
      })
      onSaved()
    } catch (err) {
      const { text, field } = llmKeyProblem(err)
      fail(text, field)
    } finally {
      setSaving(false)
    }
  }

  return (
    <SideSheet
      open={open}
      title={isNew ? 'Key added' : 'Edit key'}
      isDirty={isDirty}
      busy={saving}
      action="Save"
      cancel={isNew ? 'Not now' : undefined}
      problem={problem}
      onSubmit={() => void save()}
      onClose={onClose}
    >
      {isNew ? (
        <p className="muted">
          “{row.label}” is ready. Pick the model that Ask AI starts with, or
          pick one in each chat.
        </p>
      ) : (
        <TextField
          name="label"
          label="Label"
          maxLength={LLM_KEY_LABEL_MAX}
          autoComplete="off"
          value={values.label}
          error={problem?.field === 'label' ? problem.text : null}
          onChange={(label) => change({ label })}
        />
      )}
      <ModelField
        name="model"
        label="Default model"
        hint={
          isNew
            ? undefined
            : 'Ask AI starts with it. You can pick another in any chat.'
        }
        value={values.model}
        list={models[id]}
        emptyLabel="None. Pick one in each chat"
        error={problem?.field === 'model' ? problem.text : null}
        onChange={(model) => change({ model })}
        onRetry={() => void session.loadModels(id)}
      />
    </SideSheet>
  )
}

const NO_KEY = { key: '' }

function ReplaceSheet({
  open,
  row,
  onClose,
  onReplaced,
}: {
  open: boolean
  row: LlmKey
  onClose: () => void
  onReplaced: () => void
}) {
  const { values, change, isDirty, problem, fail } = useSheetValues(
    open,
    NO_KEY,
  )
  const [saving, setSaving] = useState(false)

  async function replace() {
    const gap = llmKeyGap(values)
    if (gap) return fail(gap.text, gap.field)
    setSaving(true)
    try {
      await replaceLlmKey(row.id, values.key.trim())
      change(NO_KEY)
      onReplaced()
    } catch (err) {
      const { text, field } = llmKeyProblem(err)
      fail(text, field)
    } finally {
      setSaving(false)
    }
  }

  return (
    <SideSheet
      open={open}
      title="Replace key"
      isDirty={isDirty}
      busy={saving}
      action="Replace key"
      problem={problem}
      onSubmit={() => void replace()}
      onClose={() => {
        change(NO_KEY)
        onClose()
      }}
    >
      <p className="muted">{llmKeyName(row)}</p>
      <SecretField
        label="New key"
        hint="Ask AI uses it from now on. Delete the old one at the provider."
        value={values.key}
        error={problem?.field === 'key' ? problem.text : null}
        onChange={(key) => change({ key })}
      />
      <p className="field-hint">{PROVIDER_SEES}</p>
    </SideSheet>
  )
}

/** A key on its way in. Dots only, and no browser or password manager keeps it. */
function SecretField({
  label,
  hint,
  value,
  error,
  onChange,
}: {
  label: string
  hint: string
  value: string
  error: string | null
  onChange: (value: string) => void
}) {
  return (
    <FormField label={label} hint={hint} error={error}>
      {(ties) => (
        <input
          {...ties}
          type="password"
          name="key"
          className="input"
          value={value}
          placeholder="Paste the key"
          autoComplete="off"
          spellCheck={false}
          data-1p-ignore
          data-lpignore="true"
          onChange={(event) => onChange(event.target.value)}
        />
      )}
    </FormField>
  )
}
