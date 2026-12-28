import { defineCloudflareConfig } from '@opennextjs/cloudflare'
import staticAssetsIncrementalCache from '@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache'

/**
 * Runs the panel on Cloudflare Workers. Pages made at build time come from the
 * Worker's own files and change with a deploy. That cache cannot be written to,
 * so nothing here may count on `revalidate`: Home is made on each request, and
 * the other pages ask the API from the browser.
 *
 * `enableCacheInterception` stays off. It answers a little sooner, but it tells
 * browsers that they may use an old page for 30 days, also after a deploy. A
 * `Cache-Control` for all pages in `next.config.ts` is no way round it: that
 * takes the `no-store` off the pages with someone's data.
 */
export default defineCloudflareConfig({
  incrementalCache: staticAssetsIncrementalCache,
})
