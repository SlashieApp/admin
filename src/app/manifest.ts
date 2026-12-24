import type { MetadataRoute } from 'next'

import { MENU_COLOR, PAGE_COLOR } from '@/lib/brand'
import { ADMIN_HOME } from '@/lib/nav'

const NAME = 'Slashie Admin'

/**
 * What a phone or a computer needs to install the panel: its name, its icons,
 * and that it opens like an app, without the bars of a browser.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    // Says it is still the same app if Home ever gets another address.
    id: '/',
    name: NAME,
    short_name: NAME,
    description: 'Where the Slashie team runs Slashie. Private.',
    start_url: ADMIN_HOME,
    scope: '/',
    display: 'standalone',
    theme_color: MENU_COLOR,
    background_color: PAGE_COLOR,
    icons: [
      { src: '/images/app-icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/images/app-icon-512.png', sizes: '512x512', type: 'image/png' },
      // Android cuts these to its own shape, so the mark is smaller in them.
      {
        src: '/images/app-icon-maskable-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'maskable',
      },
      {
        src: '/images/app-icon-maskable-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  }
}
