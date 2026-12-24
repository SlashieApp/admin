import type { Metadata } from 'next'

import { AiKeys } from '@/components/AiKeys'

export const metadata: Metadata = { title: 'Provider keys' }

export default function ProviderKeysPage() {
  return <AiKeys />
}
