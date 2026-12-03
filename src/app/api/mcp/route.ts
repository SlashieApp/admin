import { createAdminMcpClient } from '@/server/mcp/client'
import { handleMcpHttp } from '@/server/mcp/http'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

const client = createAdminMcpClient()

function handle(request: Request) {
  return handleMcpHttp(request, client)
}

export const GET = handle
export const POST = handle
export const DELETE = handle
