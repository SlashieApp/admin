import type { NextConfig } from 'next'

/** Any of these with it, and it is a search in People. */
const OTHER_FILTERS = ['q', 'worker', 'disabled', 'from', 'to', 'check']

/**
 * On every page. The first was the old host's own, and Cloudflare adds none.
 * Nothing may show the panel in a frame: a press there could be a trick.
 */
const SECURITY_HEADERS = [
  { key: 'Strict-Transport-Security', value: 'max-age=63072000' },
  { key: 'Content-Security-Policy', value: "frame-ancestors 'none'" },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
]

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Next would write notes of its own into AGENTS.md each time `next dev` starts,
  // and stop an agent's first run to talk about updates. That file is ours.
  agentRules: false,
  experimental: { agentUpgrade: false },
  transpilePackages: ['mapbox-gl'],
  async headers() {
    return [{ source: '/:path*', headers: SECURITY_HEADERS }]
  },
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
