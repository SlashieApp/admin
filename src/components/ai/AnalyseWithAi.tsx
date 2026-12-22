'use client'

import { Sparkles } from 'lucide-react'

import { useAgent } from '@/lib/ai/agent'
import type { AgentQuestion } from '@/lib/ai/questions'

/**
 * Opens the agent on a prepared question about what is on this page (BE-174).
 * The questions are in `lib/ai/questions`.
 */
export function AnalyseWithAi({
  question,
  children = 'Analyse with AI',
}: {
  question: AgentQuestion
  children?: string
}) {
  const session = useAgent()
  return (
    <button type="button" className="btn" onClick={() => void session.analyse(question)}>
      <Sparkles size={16} aria-hidden />
      {children}
    </button>
  )
}
