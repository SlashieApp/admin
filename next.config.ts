import type { NextConfig } from 'next'

/** Any of these with it, and it is a search in People. */
const OTHER_FILTERS = ['q', 'worker', 'disabled', 'from', 'to', 'check']

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Next would write notes of its own into AGENTS.md each time `next dev` starts,
  // and stop an agent's first run to talk about updates. That file is ours.
  agentRules: false,
  experimental: { agentUpgrade: false },
  transpilePackages: ['mapbox-gl'],
  async redirects() {
    return [
      {
        // The workers who wait for a check were a filter of People. They are a
        // tab of the Inbox now (FE-724), and links from before then stay good.
        source: '/users',
        has: [{ type: 'query', key: 'rtw', value: 'waiting' }],
        missing: OTHER_FILTERS.map((key) => ({ type: 'query', key })),
        destination: '/checks',
        permanent: false,
      },
    ]
  },
}

export default nextConfig
