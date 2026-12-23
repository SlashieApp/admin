import { NextResponse } from 'next/server'

import { answerAdmin } from '@/server/adminCheck'
import { fetchTaskAnalytics } from '@/server/posthog'

export async function GET(request: Request) {
  const url = new URL(request.url)
  const taskId = url.searchParams.get('taskId')?.trim() ?? ''
  if (!taskId || taskId.length > 200) {
    return NextResponse.json({ error: 'taskId required' }, { status: 400 })
  }

  return answerAdmin((token) => fetchTaskAnalytics(taskId, token))
}
