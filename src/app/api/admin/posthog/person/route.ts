import { NextResponse } from 'next/server'

import { answerAdmin } from '@/server/adminCheck'
import { fetchPersonAnalytics } from '@/server/posthog'

export async function GET(request: Request) {
  const url = new URL(request.url)
  const userId = url.searchParams.get('userId')?.trim() ?? ''
  const email = url.searchParams.get('email')?.trim() || null
  if (!userId || userId.length > 200) {
    return NextResponse.json({ error: 'userId required' }, { status: 400 })
  }

  return answerAdmin((token) => fetchPersonAnalytics({ userId, email }, token))
}
