'use client'

import { usePathname } from 'next/navigation'
import { useState } from 'react'

import { ProviderKeys } from '@/components/ai/ProviderKeys'
import { Header } from '@/components/Header'
import { type MadeKey, OutsideKeys } from '@/components/OutsideKeys'
import { Segmented } from '@/components/Segmented'
import { UndoNotice } from '@/components/UndoNotice'
import { AI_KEYS_PATH, PROVIDER_KEYS_PATH } from '@/lib/ai/context'
import { showFilters } from '@/lib/filterForm'
import { usePageTitle } from '@/lib/usePageTitle'
import { useNotice } from '@/lib/useStatusChange'

type Tab = 'outside' | 'agent'

const TABS: Record<
  Tab,
  { path: string; title: string; label: string; about: string; add: string }
> = {
  outside: {
    path: AI_KEYS_PATH,
    title: 'AI keys',
    label: 'Outside assistants',
    about:
      'Keys Slashie gives out, so an assistant outside this panel can do what the panel can.',
    add: 'Make a key',
  },
  agent: {
    path: PROVIDER_KEYS_PATH,
    title: 'Provider keys',
    label: 'Ask AI',
    about: 'Keys Slashie has with AI providers. Ask AI runs on them.',
    add: 'Add a provider key',
  },
}

/** AI keys (FE-730): two kinds, a tab each, and each tab has its own address. */
export function AiKeys() {
  const tab: Tab = usePathname() === PROVIDER_KEYS_PATH ? 'agent' : 'outside'
  /** Whose form is open: a browser's Back can change the tab under it. */
  const [adds, setAdds] = useState<Tab | null>(null)
  /** In this page's memory only, also while the other tab is open. */
  const [made, setMade] = useState<MadeKey | null>(null)
  const { notice, say, closeNotice } = useNotice()
  const { title, about, add } = TABS[tab]
  usePageTitle(title)

  const addButton = (place: 'on-phone' | 'not-on-phone') => (
    <button
      type="button"
      className={`btn btn-primary ${place}`}
      aria-haspopup="dialog"
      onClick={() => setAdds(tab)}
    >
      {add}
    </button>
  )

  return (
    <section className="stack">
      <Header title="AI keys" actions={addButton('not-on-phone')} />
      <div className="keys-which">
        <Segmented
          label="Which keys"
          value={tab}
          options={[
            { value: 'outside', label: TABS.outside.label },
            { value: 'agent', label: TABS.agent.label },
          ]}
          onChange={(next) => {
            if (next !== tab) showFilters(TABS[next].path)
          }}
          className="is-full"
        />
        <p>{about}</p>
      </div>
      {addButton('on-phone')}
      {tab === 'agent' ? (
        <ProviderKeys
          adds={adds === 'agent'}
          onAddClose={() => setAdds(null)}
          say={say}
        />
      ) : (
        <OutsideKeys
          adds={adds === 'outside'}
          onAddClose={() => setAdds(null)}
          made={made}
          onMade={setMade}
          say={say}
        />
      )}
      <UndoNotice notice={notice} onClose={closeNotice} />
    </section>
  )
}
