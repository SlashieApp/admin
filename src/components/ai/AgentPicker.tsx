'use client'

import { useEffect, useId } from 'react'

import { useAgent, useAgentState } from '@/lib/ai/agent'
import { ModelField } from '@/components/ai/ModelField'
import { activeKey, activeModel } from '@/lib/ai/agentSession'
import { PROVIDER_LABELS } from '@/lib/ai/providers'

/** The key and the model the next step uses. Both can change in the middle of a chat. */
export function AgentPicker() {
  const session = useAgent()
  const state = useAgentState()
  const key = activeKey(state)
  const keyId = useId()
  const id = key?.id

  useEffect(() => {
    if (id) void session.loadModels()
  }, [id, session])

  if (!key) return null
  return (
    <div className="agent-picker">
      <div className="field">
        <label htmlFor={keyId}>Key</label>
        <select
          id={keyId}
          className="input"
          value={key.id}
          onChange={(event) => session.pickKey(event.target.value)}
        >
          {state.keys?.map((one) => (
            <option key={one.id} value={one.id}>
              {one.label} · {PROVIDER_LABELS[one.provider]}
            </option>
          ))}
        </select>
      </div>
      <ModelField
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
