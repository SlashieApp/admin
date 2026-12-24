'use client'

import { ArrowUp, Square } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useId, useRef, type ReactNode } from 'react'

import { AgentMarkdown } from '@/components/ai/AgentMarkdown'
import { AgentPicker } from '@/components/ai/AgentPicker'
import { useAgent, useAgentChat, useAgentState } from '@/lib/ai/agent'
import { ChangeCard } from '@/components/ai/ChangeCard'
import { ChangeLine, LookupLine } from '@/components/ai/ToolLines'
import { isReady } from '@/lib/ai/agentSession'
import { CHAT_NOTICES, chatItems, type ChatItem } from '@/lib/ai/chatView'
import { PROVIDER_KEYS_PATH } from '@/lib/ai/context'
import { PROVIDER_SEES } from '@/lib/ai/llmKeys'
import { STARTERS } from '@/lib/ai/questions'
import { dropSecondPress } from '@/lib/doublePress'
import { useKeptFocus } from '@/lib/useKeptFocus'

/** The chat itself, the same in the drawer and on the agent's own page. */
export function AgentPanel() {
  const session = useAgent()
  const state = useAgentState()

  // Read again each time it opens: a key may have been added meanwhile.
  useEffect(() => {
    void session.loadKeys()
  }, [session])

  if (state.keysError && !state.keys) {
    return (
      <div className="banner banner-error load-error" role="alert">
        <p>The agent could not start. {state.keysError}</p>
        <button type="button" className="btn" onClick={() => void session.loadKeys()}>
          Try again
        </button>
      </div>
    )
  }
  if (!state.keys) return <p className="muted">Loading the agent…</p>
  if (state.keys.length === 0) return <NoKeys />
  return (
    <div className="agent">
      <AgentPicker />
      <AgentLog />
      <Composer />
    </div>
  )
}

function NoKeys() {
  return (
    <div className="stack">
      <p>
        The agent runs on your own key from an AI provider: Anthropic, OpenAI,
        Google, xAI or OpenRouter. There is none yet.
      </p>
      <p>
        <Link href={PROVIDER_KEYS_PATH} className="btn btn-primary">
          Add a provider key
        </Link>
      </p>
    </div>
  )
}

function AgentLog() {
  const session = useAgent()
  const { queued } = useAgentState()
  const chat = useAgentChat()
  const items = chatItems(chat)
  // A card goes away once it is answered.
  const log = useKeptFocus<HTMLDivElement>()
  const atEnd = useRef(true)
  const isEmpty = items.length === 0 && !queued
  const kind = items.at(-1)?.kind
  // The admin's own message, and a card that waits for them.
  const mustShow = kind === 'question' || kind === 'card'

  // Follow the chat, unless the admin has scrolled up to read something. The
  // welcome is read from its start.
  useEffect(() => {
    const box = log.current
    const last = box?.lastElementChild
    if (!box || !last || isEmpty || !(atEnd.current || mustShow)) return
    const isTall = last.clientHeight > box.clientHeight
    last.scrollIntoView({ block: isTall ? 'start' : 'end' })
  }, [log, items.length, isEmpty, mustShow, chat.busy, chat.error, chat.notice, queued])

  return (
    <div
      ref={log}
      className="agent-log"
      role="log"
      aria-label="Chat with the agent"
      tabIndex={0}
      onScroll={({ currentTarget: box }) => {
        atEnd.current = box.scrollHeight - box.scrollTop - box.clientHeight < 80
      }}
    >
      {isEmpty ? <Welcome /> : null}
      {items.map((item) => (
        <Item key={item.key} item={item} />
      ))}
      {chat.busy === 'thinking' ? (
        <div className="agent-thinking">
          <span className="agent-dot" aria-hidden />
          Thinking…
        </div>
      ) : null}
      {chat.error ? (
        <Stopped tone="banner-error" action="Try again">
          {chat.error}
        </Stopped>
      ) : null}
      {chat.notice ? (
        <Stopped tone="banner-warn" action={CHAT_NOTICES[chat.notice].action}>
          {CHAT_NOTICES[chat.notice].words}
        </Stopped>
      ) : null}
      {queued ? <Queued label={queued.label} onStart={() => void session.startQueued()} /> : null}
    </div>
  )
}

function Welcome() {
  const session = useAgent()
  const ready = isReady(useAgentState())
  return (
    <div className="agent-welcome">
      <p>
        Ask about people, tasks, reports, feedback or the numbers. The agent
        looks things up by itself. Before it changes anything it shows you what,
        and waits for you to confirm.
      </p>
      <ul>
        {STARTERS.map((text) => (
          <li key={text}>
            <button
              type="button"
              className="btn"
              disabled={!ready}
              onClick={() => void session.ask(text)}
            >
              {text}
            </button>
          </li>
        ))}
      </ul>
      <p className="meta">{PROVIDER_SEES}</p>
    </div>
  )
}

function Item({ item }: { item: ChatItem }) {
  const { chat } = useAgent()
  const { busy } = useAgentChat()
  switch (item.kind) {
    case 'question':
      return <div className="agent-question">{item.text}</div>
    case 'answer':
      return (
        <div className="agent-answer">
          <AgentMarkdown text={item.text} />
        </div>
      )
    case 'lookup':
      return <LookupLine item={item} />
    case 'change':
      return <ChangeLine item={item} />
    case 'card':
      return (
        <ChangeCard
          card={item.card}
          busy={busy !== null}
          onConfirm={() => void chat.confirm(item.card.call.id)}
          onDecline={() => void chat.decline(item.card.call.id)}
        />
      )
  }
}

/** The chat stands still: why, and the way on if there is one. */
function Stopped({
  tone,
  action,
  children,
}: {
  tone: 'banner-error' | 'banner-warn'
  action: string | null
  children: ReactNode
}) {
  const { chat } = useAgent()
  return (
    <div className={`banner ${tone} agent-stopped`} role="alert">
      <p>{children}</p>
      {action ? (
        <button type="button" className="btn btn-small" onClick={() => void chat.goOn()}>
          {action}
        </button>
      ) : null}
    </div>
  )
}

function Queued({ label, onStart }: { label: string; onStart: () => void }) {
  const ready = isReady(useAgentState())
  return (
    <div className="agent-card" role="group" aria-label={label}>
      <h3>{label}</h3>
      <p>
        {ready
          ? 'Ready to start.'
          : 'Pick a model above to start. Give the key a default model on the AI keys page and this step goes away.'}
      </p>
      <div className="confirm-actions">
        <button type="button" className="btn btn-primary" disabled={!ready} onClick={onStart}>
          Start
        </button>
      </div>
    </div>
  )
}

function Composer() {
  const session = useAgent()
  const state = useAgentState()
  const chat = useAgentChat()
  const id = useId()
  const form = useKeptFocus<HTMLFormElement>()
  const canSend = isReady(state) && !chat.busy && state.draft.trim() !== ''

  // Send and Stop take each other's place, so the second press of a double click
  // would do the opposite of the first.
  function send() {
    if (!canSend) return
    dropSecondPress(performance.now())
    void session.ask(state.draft)
  }

  function stop() {
    dropSecondPress(performance.now())
    session.chat.stop()
  }

  return (
    <form
      ref={form}
      tabIndex={-1}
      className="agent-composer"
      onSubmit={(event) => {
        event.preventDefault()
        send()
      }}
    >
      <label htmlFor={id} className="visually-hidden">
        Message to the agent
      </label>
      <textarea
        id={id}
        className="textarea"
        rows={1}
        value={state.draft}
        placeholder={isReady(state) ? 'Ask the agent' : 'Pick a model first'}
        onChange={(event) => session.setDraft(event.target.value)}
        onKeyDown={(event) => {
          // Enter also ends a word being written in Chinese. That one is not "send".
          if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
          event.preventDefault()
          send()
        }}
      />
      {/* The keys keep React from making one button into the other: Stop would
          be the submit button before its own press is over, and send the draft. */}
      {chat.busy === 'thinking' ? (
        <button
          key="stop"
          type="button"
          className="btn agent-send"
          aria-label="Stop the agent"
          onClick={stop}
        >
          <Square size={16} aria-hidden />
        </button>
      ) : (
        <button
          key="send"
          type="submit"
          className="btn btn-primary agent-send"
          aria-label="Send"
          disabled={!canSend}
        >
          <ArrowUp size={18} aria-hidden />
        </button>
      )}
      <button
        type="button"
        className="link-button agent-new"
        disabled={chat.messages.length === 0 || chat.busy === 'changing'}
        onClick={session.newChat}
      >
        New chat
      </button>
    </form>
  )
}
