import { agentAccess } from '@/server/ai/access'
import { handleChat } from '@/server/ai/http'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'
/** A model may think for minutes. */
export const maxDuration = 300

export function POST(request: Request) {
  return handleChat(request, agentAccess)
}
