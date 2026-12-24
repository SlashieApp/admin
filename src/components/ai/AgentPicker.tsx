'use client'

import { useEffect } from 'react'

import { ModelPill, PickPill } from '@/components/ai/ModelField'
import { useAgent, useAgentState } from '@/lib/ai/agent'
import { activeKey, activeModel } from '@/lib/ai/agentSession'
import { PROVIDER_LABELS } from '@/lib/ai/providers'

/** The key and the model the next step uses. Both can change in the middle of a chat. */
export function AgentPicker() {
  const session = useAgent()
  const state = useAgentState()
  const key = activeKey(state)
  const id = key?.id

  useEffect(() => {
    if (id) void session.loadModels()
  }, [id, session])

  if (!state.keys && !state.keysError) {
    return (
      <div className="agent-picks" aria-hidden>
        <span className="agent-pick is-bone" />
        <span className="agent-pick is-bone" />
      </div>
    )
  }
  if (!key) return null
  return (
    <div className="agent-picks">
      <PickPill name={key.label}>
        <select
          aria-label="Key"
          value={key.id}
          onChange={(event) => session.pickKey(event.target.value)}
        >
          {state.keys?.map((one) => (
            <option key={one.id} value={one.id}>
              {one.label} · {PROVIDER_LABELS[one.provider]}
            </option>
          ))}
        </select>
      </PickPill>
      <ModelPill
        // Another key has other models, so a half-typed id does not carry over.
        key={key.id}
        value={activeModel(state)}
        list={state.models[key.id]}
        emptyLabel="Pick a model"
        onChange={session.pickModel}
        onRetry={() => void session.loadModels()}
      />
    </div>
  )
}
