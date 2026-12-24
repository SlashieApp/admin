'use client'

import { Ban, Check } from 'lucide-react'
import { useId, useRef, useState, type Ref } from 'react'
import { flushSync } from 'react-dom'

import { Card, Facts } from '@/components/Card'
import { Question } from '@/components/ConfirmAction'
import { CopyButton } from '@/components/CopyButton'
import { TextField } from '@/components/FormField'
import { KeyList, KeyRow } from '@/components/KeyList'
import { RecordPart } from '@/components/RecordPart'
import { SideSheet } from '@/components/SideSheet'
import {
  AI_KEY_CAN_DO,
  AI_KEY_CANNOT_DO,
  AI_KEY_HEADER,
  AI_KEY_HEADER_VALUE,
  AI_KEY_MCP_HOST,
  AI_KEY_MCP_URL,
  AI_KEY_NAME_MAX,
  aiKeyErrorMessage,
  aiKeyMadeLine,
  aiKeyNameError,
  aiKeyProblem,
  aiKeyUseLine,
  isAiKeyRevoked,
  makeKeyQuestion,
  revokeKeyQuestion,
  workingFirst,
  workingKeysLine,
} from '@/lib/aiKeys'
import {
  fetchAiKeys,
  makeAiKey,
  revokeAiKey,
  type AiKey,
} from '@/lib/aiKeysApi'
import { useSheetValues } from '@/lib/useFormValues'
import { useOpenRow } from '@/lib/useOpenRow'
import type { Say } from '@/lib/useStatusChange'

/** A key that was just made, with the key itself. */
export type MadeKey = { name: string; key: string }

/**
 * Keys for assistants outside this panel (FE-658), which use its controls
 * through the admin MCP. A signed-in admin names a key, sees it once, and can
 * revoke it for good. The API stores only a hash of each key (BE-165).
 */
export function OutsideKeys({
  adds,
  onAddClose,
  made,
  onMade,
  say,
}: {
  /** The form for a new key is open. */
  adds: boolean
  onAddClose: () => void
  /** The key that was just made, until Done. */
  made: MadeKey | null
  onMade: (made: MadeKey | null) => void
  say: Say
}) {
  const {
    row: keys,
    error,
    reload,
    retry,
    replace,
  } = useOpenRow({ id: 'ai-keys', load: fetchAiKeys })
  /** The key that the question is about. It stays while the question leaves. */
  const [asked, setAsked] = useState<{ key: AiKey; open: boolean } | null>(null)
  const [revoking, setRevoking] = useState<string | null>(null)
  const newKey = useRef<HTMLElement>(null)

  async function revoke(key: AiKey) {
    setRevoking(key.id)
    try {
      const revoked = await revokeAiKey(key.id)
      replace((all) => all.map((one) => (one.id === key.id ? revoked : one)))
      say({ tone: 'ok', text: `Key “${key.name}” revoked.` })
    } catch (err) {
      say({
        tone: 'error',
        text: `Could not revoke “${key.name}”. ${aiKeyErrorMessage(err)}`,
      })
    } finally {
      setRevoking(null)
      // Also after a failure: only the answer can have got lost.
      reload()
    }
  }

  return (
    <div className="record">
      <RecordPart className="record-main">
        {made ? (
          <NewKey made={made} place={newKey} onDone={() => onMade(null)} />
        ) : null}
        <KeyList
          label="Keys for outside assistants"
          keys={keys && workingFirst(keys)}
          error={error}
          onRetry={retry}
          none="No keys yet. Make one to connect an assistant."
          note={workingKeysLine(keys ?? [])}
        >
          {(key) => (
            <KeyRow
              name={key.name}
              last4={key.last4}
              isOff={isAiKeyRevoked(key)}
              added={aiKeyMadeLine(key)}
              used={aiKeyUseLine(key)}
            >
              {isAiKeyRevoked(key) ? null : (
                <button
                  type="button"
                  className="link-button"
                  aria-haspopup="dialog"
                  aria-disabled={revoking !== null}
                  onClick={() => {
                    if (!revoking) setAsked({ key, open: true })
                  }}
                >
                  {revoking === key.id ? 'Revoking…' : 'Revoke'}
                  <span className="visually-hidden"> {key.name}</span>
                </button>
              )}
            </KeyRow>
          )}
        </KeyList>
      </RecordPart>

      <RecordPart className="record-beside">
        <Card title="What a key can do">
          <p className="card-say">
            It works until you revoke it. What an assistant changes is recorded
            under the key’s name. Ask AI does not need one. It runs on the
            provider keys.
          </p>
          <ul className="ticks">
            {AI_KEY_CAN_DO.map((line) => (
              <li key={line}>
                <Check size={16} aria-hidden />
                {line}
              </li>
            ))}
            <li className="is-not">
              <Ban size={16} aria-hidden />
              {AI_KEY_CANNOT_DO}
            </li>
          </ul>
          <HowTo />
        </Card>
      </RecordPart>

      <MakeSheet
        open={adds}
        onClose={onAddClose}
        onFailed={reload}
        onMade={({ key, aiKey }) => {
          flushSync(() => {
            onAddClose()
            onMade({ name: aiKey.name, key })
            replace((all) => [aiKey, ...all])
          })
          // It has to be copied now, so it gets the focus.
          newKey.current?.focus()
          reload()
        }}
      />
      {asked ? (
        <Question
          open={asked.open}
          about={asked.key.name}
          text={revokeKeyQuestion(asked.key)}
          yes="Revoke key"
          danger
          onYes={() => void revoke(asked.key)}
          onClose={() => setAsked({ ...asked, open: false })}
        />
      ) : null}
    </div>
  )
}

/** The only place where a key is ever shown. It goes with Done, or with the page. */
function NewKey({
  made,
  place,
  onDone,
}: {
  made: MadeKey
  place: Ref<HTMLElement>
  onDone: () => void
}) {
  const id = useId()
  return (
    <section
      ref={place}
      className="card key-new"
      tabIndex={-1}
      aria-labelledby={id}
    >
      <p id={id}>
        <strong>Key “{made.name}” made. Copy it now.</strong> It is not shown
        again. Put it straight into the assistant’s settings, never into a chat,
        a document or a repository.
      </p>
      <div className="key-shown">
        <code>{made.key}</code>
        <CopyButton value={made.key} label="Copy key" />
      </div>
      <div className="card-actions">
        <button type="button" className="btn" onClick={onDone}>
          Done, hide the key
        </button>
      </div>
      <HowTo />
    </section>
  )
}

/** Where an assistant sends what it asks, and where the key goes. */
function HowTo() {
  return (
    <details className="disclosure card-fold">
      <summary>How an assistant uses it</summary>
      <div className="card-fold-in key-how">
        <Facts
          facts={[
            [
              'MCP address',
              <>
                <code>{AI_KEY_MCP_URL}</code>
                <CopyButton
                  value={AI_KEY_MCP_URL}
                  what="the MCP address"
                  className="link-button"
                />
              </>,
            ],
            [
              'Header',
              <code key="header">
                {AI_KEY_HEADER}: {AI_KEY_HEADER_VALUE}
              </code>,
            ],
          ]}
        />
        <ul>
          <li>
            In a Claude Code cloud session: save it as the environment’s network
            secret for <code>{AI_KEY_MCP_HOST}</code>, header{' '}
            <code>{AI_KEY_HEADER}</code>, prefix <code>Bearer</code>.
          </li>
          <li>
            On your computer: add the address to the assistant’s MCP settings,
            with the key in that header.
          </li>
        </ul>
        <p>
          Never put the key in the address, a chat, a document or a repository.
        </p>
      </div>
    </details>
  )
}

const NO_NAME = { name: '' }

/** Names a new key, and asks before it is made. */
function MakeSheet({
  open,
  onClose,
  onMade,
  onFailed,
}: {
  open: boolean
  onClose: () => void
  onMade: (answer: { key: string; aiKey: AiKey }) => void
  onFailed: () => void
}) {
  const { values, change, isDirty, problem, fail } = useSheetValues(
    open,
    NO_NAME,
  )
  const [asks, setAsks] = useState(false)
  const [making, setMaking] = useState(false)
  const name = values.name.trim()

  async function make() {
    setMaking(true)
    try {
      onMade(await makeAiKey(name))
    } catch (err) {
      const { text, field } = aiKeyProblem(err)
      fail(text, field)
      onFailed()
    } finally {
      setMaking(false)
    }
  }

  return (
    <>
      <SideSheet
        open={open}
        title="Make a key"
        isDirty={isDirty}
        busy={making}
        action="Make a key"
        doing="Making…"
        problem={problem}
        onSubmit={() => {
          const wrong = aiKeyNameError(name)
          if (wrong) fail(wrong, 'name')
          else setAsks(true)
        }}
        onClose={onClose}
      >
        <TextField
          name="name"
          label="Name"
          hint="Name it after where it will be used, so you know which to revoke. The key is shown once."
          placeholder="Claude Code, cloud sessions"
          maxLength={AI_KEY_NAME_MAX}
          autoComplete="off"
          value={values.name}
          error={problem?.field === 'name' ? problem.text : null}
          onChange={(next) => change({ name: next })}
        />
      </SideSheet>
      <Question
        open={asks}
        about={name}
        text={makeKeyQuestion(name)}
        yes="Make the key"
        onYes={() => void make()}
        onClose={() => setAsks(false)}
      />
    </>
  )
}
