'use client'

import { useEffect, useId, useState } from 'react'

import { ConfirmAction } from '@/components/ConfirmAction'
import { CopyButton } from '@/components/CopyButton'
import { DataTable, type DataColumn } from '@/components/DataTable'
import {
  AdminAiKeys,
  AdminCreateAiKey,
  AdminRevokeAiKey,
} from '@/graphql/operations'
import {
  AI_KEY_HEADER,
  AI_KEY_MCP_URL,
  AI_KEY_NAME_MAX,
  aiKeyErrorMessage,
  aiKeyLastUsedLabel,
  aiKeyMadeLabel,
  aiKeyNameError,
  aiKeyRevokedLine,
  isAiKeyRevoked,
  makeKeyQuestion,
  revokeKeyQuestion,
} from '@/lib/aiKeys'
import { apolloClient } from '@/lib/apollo'
import type {
  AdminAiKeysQuery,
  AdminCreateAiKeyMutation,
  AdminRevokeAiKeyMutation,
} from '@codegen/schema'

type Key = AdminAiKeysQuery['adminAiKeys'][number]

/** A key that was just made. Held in this screen's memory only, until Done. */
type MadeKey = { name: string; key: string }

// `no-cache` throughout: the list is always read fresh, and a new key is
// never written to the Apollo cache.
async function fetchKeys(): Promise<Key[]> {
  const result = await apolloClient.query<AdminAiKeysQuery>({
    query: AdminAiKeys,
    fetchPolicy: 'no-cache',
  })
  return result.data?.adminAiKeys ?? []
}

/**
 * AI keys (FE-658): keys an AI assistant uses to reach this panel's controls
 * through the admin MCP. A signed-in admin names a key, sees it once, and
 * can revoke it for good. The API stores only a hash of each key (BE-165).
 */
export function AiKeys() {
  const [keys, setKeys] = useState<Key[]>([])
  const [loading, setLoading] = useState(true)
  const [listError, setListError] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [showNameError, setShowNameError] = useState(false)
  const [making, setMaking] = useState(false)
  const [makeError, setMakeError] = useState<string | null>(null)
  const [made, setMade] = useState<MadeKey | null>(null)
  const [revokingId, setRevokingId] = useState<string | null>(null)
  const [revokeError, setRevokeError] = useState<string | null>(null)
  const nameId = useId()
  const nameErrorId = `${nameId}-error`
  const nameHintId = `${nameId}-hint`

  // Bumped after a key is made or revoked, to read the list again.
  const [reload, setReload] = useState(0)

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const rows = await fetchKeys()
        if (cancelled) return
        setKeys(rows)
        setListError(null)
      } catch (error) {
        if (!cancelled) setListError(aiKeyErrorMessage(error))
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [reload])

  const nameError = aiKeyNameError(name)

  async function onMake() {
    setMaking(true)
    setMakeError(null)
    try {
      const result = await apolloClient.mutate<AdminCreateAiKeyMutation>({
        mutation: AdminCreateAiKey,
        variables: { name: name.trim() },
        fetchPolicy: 'no-cache',
      })
      const payload = result.data?.adminCreateAiKey
      if (!payload) throw new Error('adminCreateAiKey returned nothing')
      setMade({ name: payload.aiKey.name, key: payload.key })
      setName('')
      setShowNameError(false)
      setReload((count) => count + 1)
    } catch (error) {
      setMakeError(aiKeyErrorMessage(error))
    } finally {
      setMaking(false)
    }
  }

  async function onRevoke(key: Key) {
    setRevokingId(key.id)
    setRevokeError(null)
    try {
      await apolloClient.mutate<AdminRevokeAiKeyMutation>({
        mutation: AdminRevokeAiKey,
        variables: { id: key.id },
        fetchPolicy: 'no-cache',
      })
    } catch (error) {
      setRevokeError(aiKeyErrorMessage(error))
    } finally {
      setRevokingId(null)
      setReload((count) => count + 1)
    }
  }

  const dim = (key: Key) => (isAiKeyRevoked(key) ? 'muted' : undefined)

  const keyCell = (key: Key) => (
    <div className={dim(key)}>
      <div className="ai-key-name">
        <strong>{key.name}</strong>
        {isAiKeyRevoked(key) ? <span className="pill pill-warn">Revoked</span> : null}
      </div>
      <div className="meta mono">ends {key.last4}</div>
    </div>
  )

  const revokeCell = (key: Key) =>
    isAiKeyRevoked(key) ? (
      <span className="meta">{aiKeyRevokedLine(key)}</span>
    ) : (
      <ConfirmAction
        label="Revoke"
        busyLabel="Revoking…"
        confirmLabel="Revoke key"
        confirmText={revokeKeyQuestion(key)}
        busy={revokingId !== null}
        danger
        onConfirm={() => void onRevoke(key)}
      />
    )

  const columns: DataColumn<Key>[] = [
    { key: 'key', header: 'Key', render: keyCell },
    {
      key: 'madeBy',
      header: 'Made by',
      render: (key) => <span className={dim(key)}>{key.madeBy}</span>,
    },
    {
      key: 'made',
      header: 'Made',
      render: (key) => <span className={dim(key)}>{aiKeyMadeLabel(key)}</span>,
    },
    {
      key: 'lastUsed',
      header: 'Last used',
      render: (key) => (
        <span className={dim(key)}>{aiKeyLastUsedLabel(key)}</span>
      ),
    },
    { key: 'revoke', header: 'Revoke', render: revokeCell },
  ]

  return (
    <section className="stack">
      <div className="page-intro">
        <h1>AI keys</h1>
        <p className="muted">
          A key lets an AI assistant use Slashie admin through the admin MCP.
        </p>
      </div>

      <div className="section stack ai-key-about">
        <h2>What a key can do</h2>
        <p>
          A key can do everything this admin panel can, through the admin MCP.
          A key cannot make, list or revoke keys.
        </p>
        <p className="muted">
          A change made with a key is recorded as &quot;AI key (its name), made
          by (the admin who made it)&quot;. A key works until it is revoked,
          also after the admin who made it signs out. It stops working if that
          admin is removed.
        </p>
        <h2>How an assistant uses it</h2>
        <dl className="ai-key-facts">
          <dt>MCP address</dt>
          <dd>
            <code className="mono ai-key-value">{AI_KEY_MCP_URL}</code>
            <CopyButton value={AI_KEY_MCP_URL} label="Copy address" />
          </dd>
          <dt>Header</dt>
          <dd>
            <code className="mono ai-key-value">{AI_KEY_HEADER}</code>
          </dd>
        </dl>
        <p className="muted">
          The key goes in the header only. Never put it in the address.
        </p>
      </div>

      <form
        className="section stack form"
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          setShowNameError(true)
        }}
      >
        <h2>Make a key</h2>
        <div className="field">
          <label htmlFor={nameId}>Name</label>
          <input
            id={nameId}
            className="input"
            value={name}
            maxLength={AI_KEY_NAME_MAX}
            disabled={making}
            aria-describedby={
              showNameError && nameError ? nameErrorId : nameHintId
            }
            aria-invalid={showNameError && nameError ? true : undefined}
            onChange={(event) => {
              setName(event.target.value)
              setMakeError(null)
            }}
          />
          {showNameError && nameError ? (
            <span id={nameErrorId} className="field-error" role="alert">
              {nameError}
            </span>
          ) : (
            <span id={nameHintId} className="meta field-hint">
              Say which assistant it is for, for example &quot;Claude on
              Ryan&apos;s laptop&quot;. Up to {AI_KEY_NAME_MAX} characters.
            </span>
          )}
        </div>
        {makeError ? (
          <p className="banner banner-error" role="alert">
            {makeError}
          </p>
        ) : null}
        <div className="confirm-actions">
          {nameError ? (
            <button type="submit" className="btn btn-primary">
              Make key
            </button>
          ) : (
            <ConfirmAction
              // A new name is a new question: never reuse an open one.
              key={name.trim()}
              label="Make key"
              busyLabel="Making…"
              confirmText={makeKeyQuestion(name)}
              busy={making}
              onConfirm={() => void onMake()}
            />
          )}
        </div>
      </form>

      {made ? (
        <div className="banner banner-ok stack" role="status">
          <p>
            <strong>Key &quot;{made.name}&quot; made. Copy it now.</strong> It
            is not shown again. Put it straight into the assistant&apos;s
            settings, never into a chat, a document or a repository.
          </p>
          <code className="mono ai-key-value ai-key-secret">{made.key}</code>
          <div className="confirm-actions">
            <CopyButton value={made.key} label="Copy key" />
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setMade(null)}
            >
              Done, hide the key
            </button>
          </div>
        </div>
      ) : null}

      <div className="stack">
        <h2>Keys</h2>
        {listError ? (
          <p className="banner banner-error" role="alert">
            {listError}
          </p>
        ) : null}
        {revokeError ? (
          <p className="banner banner-error" role="alert">
            {revokeError}
          </p>
        ) : null}
        {listError && keys.length === 0 ? null : (
          <DataTable
            rows={keys}
            columns={columns}
            rowKey={(key) => key.id}
            loading={loading}
            empty="No keys yet. Make one above to connect an assistant."
            renderCard={(key) => (
              <div className="stack">
                {keyCell(key)}
                <div className={isAiKeyRevoked(key) ? 'meta muted' : 'meta'}>
                  Made by {key.madeBy}, {aiKeyMadeLabel(key)}. Last used:{' '}
                  {aiKeyLastUsedLabel(key)}.
                </div>
                <div>{revokeCell(key)}</div>
              </div>
            )}
          />
        )}
      </div>
    </section>
  )
}
