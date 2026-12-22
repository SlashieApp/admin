import { agentAccess } from '@/server/ai/access'
import { handleModels } from '@/server/ai/http'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export function GET(request: Request) {
  return handleModels(request, agentAccess)
}
