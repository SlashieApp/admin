'use client'

import { KeyRound } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type Ref,
  type RefObject,
} from 'react'

import { AgentComposer, AskPill } from '@/components/ai/AgentComposer'
import { AgentMarkdown } from '@/components/ai/AgentMarkdown'
import { AgentPicker } from '@/components/ai/AgentPicker'
import { ChangeCard } from '@/components/ai/ChangeCard'
import { ChangeLine, LookupLine } from '@/components/ai/ToolLines'
import { LoadError } from '@/components/LoadError'
import { useAgent, useAgentChat, useAgentState } from '@/lib/ai/agent'
import { isReady, offeredNow, subjectNow } from '@/lib/ai/agentSession'
import { CHAT_NOTICES, chatItems, type ChatItem } from '@/lib/ai/chatView'
import { AGENT_PATH, PROVIDER_KEYS_PATH } from '@/lib/ai/context'
import { PROVIDER_SEES } from '@/lib/ai/llmKeys'
import { STARTERS, type AgentQuestion } from '@/lib/ai/questions'
import { readyQuestion } from '@/lib/ai/subject'
import { dropSecondPress } from '@/lib/doublePress'
import { useKeptFocus } from '@/lib/useKeptFocus'

/** Whoever has a mouse has a keyboard of their own. Else a field opens one over the chat. */
const TYPES_AT_ONCE = '(hover: hover) and (pointer: fine)'

/** The chat itself, the same in the drawer and on the agent's own page. */
export function AgentPanel() {
  const session = useAgent()
  const state = useAgentState()
  const isNew = useAgentChat().messages.length === 0
  const offered = offeredNow(state, usePathname() === AGENT_PATH)
  const panel = useRef<HTMLDivElement>(null)
  const pill = useRef<HTMLButtonElement>(null)
  const field = useRef<HTMLTextAreaElement>(null)

  // Read again each time it opens: a key may have been added meanwhile.
  useEffect(() => {
    void session.loadKeys()
  }, [session])

  function typeOn() {
    if (window.matchMedia(TYPES_AT_ONCE).matches) field.current?.focus()
  }

  // When it opens, and for a new chat, unless something on the page has the focus.
  useEffect(() => {
    const holder = document.activeElement
    const around = panel.current?.parentElement
    if (isNew && (holder === document.body || around?.contains(holder))) typeOn()
  }, [isNew])

  // The question that was asked for gets it, wherever it was: Enter asks it.
  useEffect(() => {
    if (state.offered) pill.current?.focus()
  }, [state.offered])

  return (
    <div ref={panel} className="agent">
      <AgentPicker />
      {isNew && state.keys?.length === 0 ? (
        <NoKeys field={field} />
      ) : state.keysError && !state.keys ? (
        <CannotStart why={state.keysError} />
      ) : (
        <AgentLog offered={offered} pill={pill} onTypeOn={typeOn} />
      )}
      <AgentComposer
        offered={isNew ? null : offered}
        pill={pill}
        field={field}
        onTypeOn={typeOn}
      />
    </div>
  )
}

function NoKeys({ field }: { field: RefObject<HTMLTextAreaElement | null> }) {
  const add = useRef<HTMLAnchorElement>(null)

  // The field is switched off now. If it had the focus, this is what comes next.
  useLayoutEffect(() => {
    if (document.activeElement === field.current) add.current?.focus()
  }, [field])

  return (
    <div className="agent-log">
      <div className="list-empty">
        <KeyRound size={24} aria-hidden />
        <p>There is no provider key yet.</p>
        <p className="meta">
          Ask AI runs on Slashie’s own key from an AI provider.
        </p>
        <Link ref={add} href={PROVIDER_KEYS_PATH} className="btn">
          Add a provider key
        </Link>
      </div>
    </div>
  )
}

function CannotStart({ why }: { why: string }) {
  const session = useAgent()
  const [trying, setTrying] = useState(false)
  return (
    <div className="agent-log">
      <LoadError
        busy={trying}
        onRetry={() => {
          setTrying(true)
          void session.loadKeys().then(() => setTrying(false))
        }}
      >
        Ask AI could not start. {why}
      </LoadError>
    </div>
  )
}

function AgentLog({
  offered,
  pill,
  onTypeOn,
}: {
  offered: AgentQuestion | null
  pill: Ref<HTMLButtonElement>
  onTypeOn: () => void
}) {
  const chat = useAgentChat()
  const items = chatItems(chat)
  // A card goes away once it is answered.
  const log = useKeptFocus<HTMLDivElement>()
  const atEnd = useRef(true)
  const isEmpty = items.length === 0
  const kind = items.at(-1)?.kind
  // The admin's own message, and a card that waits for them.
  const mustShow = kind === 'question' || kind === 'card'

  // Follow the chat, unless the admin has scrolled up to read something. The
  // welcome is read from its start.
  useEffect(() => {
    const box = log.current
    const last = box?.lastElementChild
    if (!box || !last || isEmpty || !(atEnd.current || mustShow)) return
    showLast(box, last)
  }, [log, items.length, isEmpty, mustShow, chat.busy, chat.error, chat.notice])

  // The field grew, or a phone's keyboard opened: the end stays in view.
  const stayAtEnd = useEffectEvent((box: HTMLElement) => {
    if (atEnd.current && !isEmpty) box.scrollTop = box.scrollHeight
  })
  useEffect(() => {
    const box = log.current
    if (!box) return
    const sized = new ResizeObserver(() => stayAtEnd(box))
    sized.observe(box)
    return () => sized.disconnect()
  }, [log])

  return (
    <div
      ref={log}
      className="agent-log"
      role="log"
      aria-label="Chat"
      tabIndex={0}
      onScroll={({ currentTarget: box }) => {
        atEnd.current = box.scrollHeight - box.scrollTop - box.clientHeight < 80
      }}
    >
      {isEmpty ? (
        <Welcome offered={offered} pill={pill} onTypeOn={onTypeOn} />
      ) : null}
      {items.map((item) => (
        <Item key={item.key} item={item} />
      ))}
      {chat.busy === 'thinking' ? (
        <p className="agent-busy">
          <span className="agent-ring" aria-hidden />
          Working on it…
        </p>
      ) : null}
      {chat.error ? (
        <Stopped failed action="Try again">
          {chat.error}
        </Stopped>
      ) : null}
      {chat.notice ? (
        <Stopped action={CHAT_NOTICES[chat.notice].action}>
          {CHAT_NOTICES[chat.notice].words}
        </Stopped>
      ) : null}
    </div>
  )
}

/**
 * Goes to the end of the chat, or to the start of an answer that is longer than
 * what is in view. Only the chat moves: `scrollIntoView` would move the page
 * beside it too.
 */
function showLast(box: HTMLElement, last: Element) {
  box.scrollTop = box.scrollHeight
  const above = box.getBoundingClientRect().top - last.getBoundingClientRect().top
  if (above > 0) box.scrollTop -= above + 16
}

function Welcome({
  offered,
  pill,
  onTypeOn,
}: {
  offered: AgentQuestion | null
  pill: Ref<HTMLButtonElement>
  onTypeOn: () => void
}) {
  const { chat } = useAgent()
  const state = useAgentState()
  const { hasLast } = useAgentChat()
  const about = subjectNow(state)
  const first = offered ?? (about && readyQuestion(about))
  return (
    <>
      <p>
        Ask about people, tasks, reports, feedback, the numbers or the wiki. It looks
        things up by itself. Before it changes anything it shows you what, and
        waits for you to confirm.
      </p>
      <p className="meta">{PROVIDER_SEES}</p>
      {state.keys && !isReady(state) ? (
        <p>
          Pick a model above to start. Give the key a default model under{' '}
          <Link href={PROVIDER_KEYS_PATH} className="inline-link">
            Provider keys
          </Link>{' '}
          and this step goes away.
        </p>
      ) : null}
      <ul className="agent-asks">
        {first ? (
          <li>
            <AskPill ref={pill} question={first} onAsk={onTypeOn} />
          </li>
        ) : null}
        {STARTERS.map((text) => (
          <li key={text}>
            <AskPill question={{ text, label: text }} onAsk={onTypeOn} />
          </li>
        ))}
      </ul>
      {hasLast ? (
        <button
          type="button"
          className="link-button agent-last"
          onClick={() => {
            dropSecondPress(performance.now())
            chat.bringBack()
          }}
        >
          Back to the last chat
        </button>
      ) : null}
    </>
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
  failed = false,
  action,
  children,
}: {
  failed?: boolean
  action: string | null
  children: ReactNode
}) {
  const { chat } = useAgent()
  return (
    <div
      className={failed ? 'agent-stopped is-bad' : 'agent-stopped'}
      role="alert"
    >
      <p>{children}</p>
      {action ? (
        <button
          type="button"
          className="btn btn-small"
          onClick={() => void chat.goOn()}
        >
          {action}
        </button>
      ) : null}
    </div>
  )
}
