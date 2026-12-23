'use client'

import Link from 'next/link'
import { useEffect, useId, useState } from 'react'

import { ConfirmAction } from '@/components/ConfirmAction'
import { CopyButton } from '@/components/CopyButton'
import { CardTable, type DataColumn } from '@/components/DataTable'
import { Header } from '@/components/Header'
import {
  AdminAiKeys,
  AdminCreateAiKey,
  AdminRevokeAiKey,
} from '@/graphql/operations'
import {
  AI_KEY_CAN_DO,
  AI_KEY_CANNOT_DO,
  AI_KEY_HEADER,
  AI_KEY_HEADER_VALUE,
  AI_KEY_MCP_HOST,
  AI_KEY_MCP_URL,
  AI_KEY_NAME_MAX,
  aiKeyEnding,
  aiKeyErrorMessage,
  aiKeyLastUsedLabel,
  aiKeyMadeLabel,
  aiKeyNameError,
  aiKeyRevokedLine,
  isAiKeyRevoked,
  makeKeyQuestion,
  revokeKeyQuestion,
  workingKeysLine,
} from '@/lib/aiKeys'
import { PROVIDER_KEYS_PATH } from '@/lib/ai/context'
import { apolloClient } from '@/lib/apollo'
import { useKeptFocus } from '@/lib/useKeptFocus'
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
  const [making, setMaking] = useState(false)
  const [makeError, setMakeError] = useState<string | null>(null)
  const [made, setMade] = useState<MadeKey | null>(null)
  const [revokingId, setRevokingId] = useState<string | null>(null)
  const [revokeError, setRevokeError] = useState<string | null>(null)
  const nameId = useId()
  const nameHintId = `${nameId}-hint`
  // "Make a key" and "Revoke" go away once they are pressed.
  const form = useKeptFocus<HTMLFormElement>()
  const list = useKeptFocus<HTMLDivElement>()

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
      <div className="meta mono">{aiKeyEnding(key)}</div>
    </div>
  )

  const revokeCell = (key: Key) =>
    isAiKeyRevoked(key) ? (
      <span className="meta">{aiKeyRevokedLine(key)}</span>
    ) : (
      <ConfirmAction
        label="Revoke"
        busyLabel="Revoking…"
        about={key.name}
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
    { key: 'revoke', header: '', className: 'ai-key-revoke', render: revokeCell },
  ]

  return (
    <section className="stack">
      <Header title="AI keys">
        <p>
          A key lets an AI assistant, such as Claude Code, do what this admin
          panel can do for you through Slashie&apos;s admin MCP. It works until
          you revoke it. What an assistant changes is recorded under the
          key&apos;s name.
        </p>
        <p>
          Ask AI, in this panel, does not need one. It runs on your{' '}
          <Link href={PROVIDER_KEYS_PATH} className="table-link">
            provider keys
          </Link>
          .
        </p>
      </Header>

      <div className="section ai-key-about">
        <div>
          <h2>What a key can do</h2>
          <ul>
            {AI_KEY_CAN_DO.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <p className="muted">{AI_KEY_CANNOT_DO}</p>
        </div>
        <div>
          <h2>How an assistant uses it</h2>
          <p>
            The MCP address is{' '}
            <code className="ai-key-value">{AI_KEY_MCP_URL}</code>, with the
            key in the <code>{AI_KEY_HEADER}</code> header as{' '}
            <code>{AI_KEY_HEADER_VALUE}</code>.
          </p>
          <ul>
            <li>
              In a Claude Code cloud session: save it as the environment&apos;s
              network secret for <code>{AI_KEY_MCP_HOST}</code>, header{' '}
              <code>{AI_KEY_HEADER}</code>, prefix <code>Bearer</code>.
            </li>
            <li>
              On your computer: add the MCP address to the assistant&apos;s MCP
              settings, with the key in that header.
            </li>
          </ul>
          <p className="muted">
            Never put the key in the address, a chat, a document or a
            repository.
          </p>
        </div>
      </div>

      <form
        ref={form}
        className="section"
        tabIndex={-1}
        noValidate
        onSubmit={(event) => event.preventDefault()}
      >
        <div>
          <h2>New key</h2>
          <p className="muted ai-key-new-hint" id={nameHintId}>
            Name it after where it will be used, so you know which to revoke.
            The key is shown once.
          </p>
        </div>
        <div className="search-row ai-key-new">
          <div className="field">
            <label htmlFor={nameId}>Name</label>
            <input
              id={nameId}
              className="input"
              value={name}
              placeholder="Claude Code, cloud sessions"
              maxLength={AI_KEY_NAME_MAX}
              disabled={making}
              aria-describedby={nameHintId}
              onChange={(event) => {
                setName(event.target.value)
                setMakeError(null)
              }}
            />
          </div>
          {nameError ? (
            <button type="button" className="btn" disabled>
              Make a key
            </button>
          ) : (
            <ConfirmAction
              // A new name is a new question: never reuse an open one.
              key={name.trim()}
              label="Make a key"
              busyLabel="Making…"
              about={name.trim()}
              confirmText={makeKeyQuestion(name)}
              busy={making}
              onConfirm={() => void onMake()}
            />
          )}
        </div>
        {makeError ? (
          <p className="banner banner-error" role="alert">
            {makeError}
          </p>
        ) : null}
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

      <div ref={list} className="stack" tabIndex={-1}>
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
          <CardTable
            rows={loading ? null : keys}
            columns={columns}
            rowKey={(key) => key.id}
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
            footer={<p className="meta">{workingKeysLine(keys)}</p>}
          />
        )}
      </div>
    </section>
  )
}
