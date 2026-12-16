import { adminMcpAccess } from '@/server/mcp/client'
import { handleMcpHttp } from '@/server/mcp/http'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

function handle(request: Request) {
  return handleMcpHttp(request, adminMcpAccess)
}

export const GET = handle
export const POST = handle
export const DELETE = handle
