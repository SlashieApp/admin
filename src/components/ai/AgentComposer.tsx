'use client'

import { ArrowUp, Square, X } from 'lucide-react'
import { useId, type Ref, type RefObject } from 'react'

import { useAgent, useAgentChat, useAgentState } from '@/lib/ai/agent'
import { isReady, subjectNow } from '@/lib/ai/agentSession'
import type { AgentQuestion } from '@/lib/ai/questions'
import { subjectWords, type AgentSubject } from '@/lib/ai/subject'
import { dropSecondPress } from '@/lib/doublePress'
import { useKeptFocus } from '@/lib/useKeptFocus'

/**
 * The foot of the chat: a question that is ready, what goes along with a
 * question, and the field.
 */
export function AgentComposer({
  offered,
  pill,
  field,
  onTypeOn,
}: {
  /** In a new chat it is the first of the questions there. */
  offered: AgentQuestion | null
  pill: Ref<HTMLButtonElement>
  field: RefObject<HTMLTextAreaElement | null>
  /** Something here was pressed and goes away. */
  onTypeOn: () => void
}) {
  const session = useAgent()
  const state = useAgentState()
  const chat = useAgentChat()
  const aboutId = useId()
  const foot = useKeptFocus<HTMLDivElement>()
  const about = subjectNow(state)
  const ready = isReady(state)
  const canSend = ready && !chat.busy && state.draft.trim() !== ''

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
    <div ref={foot} className="agent-foot" tabIndex={-1}>
      {offered || about ? (
        <div className="agent-about">
          {offered ? (
            <AskPill ref={pill} question={offered} onAsk={onTypeOn} />
          ) : null}
          {about ? (
            <About
              id={aboutId}
              subject={about}
              onDrop={() => {
                onTypeOn()
                session.dropAbout()
              }}
            />
          ) : null}
        </div>
      ) : null}
      <form
        className="agent-composer"
        onSubmit={(event) => {
          event.preventDefault()
          send()
          onTypeOn()
        }}
      >
        <textarea
          ref={field}
          rows={1}
          aria-label="Your question"
          aria-describedby={about ? aboutId : undefined}
          enterKeyHint="send"
          disabled={state.keys?.length === 0}
          value={state.draft}
          placeholder={
            ready || !state.keys
              ? 'Ask a question'
              : state.keys.length > 0
                ? 'Pick a model first'
                : 'Add a key first'
          }
          onChange={(event) => session.setDraft(event.target.value)}
          onKeyDown={(event) => {
            // Enter also ends a word being written in Chinese. That one is not "send".
            if (event.key !== 'Enter' || event.shiftKey) return
            if (event.nativeEvent.isComposing) return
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
            className="round"
            aria-label="Stop"
            onClick={stop}
          >
            <Square size={16} aria-hidden />
          </button>
        ) : (
          <button
            key="send"
            type="submit"
            className="round"
            aria-label="Send"
            disabled={!canSend}
          >
            <ArrowUp size={18} aria-hidden />
          </button>
        )}
      </form>
    </div>
  )
}

/** What is open, and goes along with a question. */
function About({
  id,
  subject,
  onDrop,
}: {
  id: string
  subject: AgentSubject
  onDrop: () => void
}) {
  const words = subjectWords(subject)
  return (
    <span className="agent-tag">
      <span id={id} className="cut">
        About {words}
      </span>
      <button
        type="button"
        aria-label={`Do not ask about ${words}`}
        onClick={onDrop}
      >
        <X size={16} aria-hidden />
      </button>
    </span>
  )
}

/** A question that is ready: one press asks it. */
export function AskPill({
  ref,
  question,
  onAsk,
}: {
  ref?: Ref<HTMLButtonElement>
  question: AgentQuestion
  onAsk: () => void
}) {
  const session = useAgent()
  const ready = isReady(useAgentState())
  const { busy } = useAgentChat()
  const isOff = !ready || busy !== null
  return (
    <button
      ref={ref}
      type="button"
      className="chip agent-ask"
      aria-disabled={isOff || undefined}
      onClick={() => {
        if (isOff) return
        dropSecondPress(performance.now())
        onAsk()
        void session.askReady(question)
      }}
    >
      {question.label}
    </button>
  )
}
