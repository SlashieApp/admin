import type { Metadata } from 'next'

import { AgentPage } from '@/components/ai/AgentPage'

export const metadata: Metadata = { title: 'AI agent' }

export default function AiAgentPage() {
  return <AgentPage />
}
