import type { Metadata } from 'next'

import { ProviderKeys } from '@/components/ai/ProviderKeys'

export const metadata: Metadata = { title: 'Provider keys' }

export default function ProviderKeysPage() {
  return <ProviderKeys />
}
