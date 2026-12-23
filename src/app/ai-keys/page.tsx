import type { Metadata } from 'next'

import { AiKeys } from '@/components/AiKeys'

export const metadata: Metadata = { title: 'AI keys' }

export default function AiKeysPage() {
  return <AiKeys />
}
