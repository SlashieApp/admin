import { agentAccess } from '@/server/ai/access'
import { handleConfirm } from '@/server/ai/http'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export function POST(request: Request) {
  return handleConfirm(request, agentAccess)
}
