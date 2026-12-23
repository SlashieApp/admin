import type { NextConfig } from 'next'

/** Any of these with it, and it is a search in People. */
const OTHER_FILTERS = ['q', 'worker', 'disabled', 'from', 'to', 'check']

const nextConfig: NextConfig = {
  poweredByHeader: false,
  transpilePackages: ['recharts', 'mapbox-gl'],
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
