import type { Metadata } from 'next'

import { AgentPage } from '@/components/ai/AgentPage'

export const metadata: Metadata = { title: 'Ask AI' }

export default function AiAgentPage() {
  return <AgentPage />
}
