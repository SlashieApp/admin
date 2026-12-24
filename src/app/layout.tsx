import type { Metadata, Viewport } from 'next'

import { AuthGate } from '@/components/AuthGate'
import { FONT_NAMES } from '@/app/fonts'
import { Providers } from '@/app/providers'
import {
  MENU_COLOR,
  PAGE_COLOR,
  slashieAppleIconSrc,
  slashieFaviconSrc,
} from '@/lib/brand'
import { PAGE_TITLES } from '@/lib/pageTitle'

import './globals.css'

export const metadata: Metadata = {
  title: PAGE_TITLES,
  description: 'Where the Slashie team runs Slashie. Private.',
  robots: { index: false, follow: false },
  icons: {
    icon: [{ url: slashieFaviconSrc(), type: 'image/svg+xml' }],
    shortcut: slashieFaviconSrc(),
    apple: {
      url: slashieAppleIconSrc(),
      sizes: '180x180',
      type: 'image/png',
    },
  },
  // The words under the icon on an iPhone. The rest is in `manifest.ts`.
  appleWebApp: { title: PAGE_TITLES.default, statusBarStyle: 'default' },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  // Colours reach the edges of the screen. What is read or pressed keeps clear
  // of the notch and the home indicator (`env()` in globals.css).
  viewportFit: 'cover',
  // On Android the page gets shorter for the keyboard, not covered by it. An
  // iPhone does not know this one: `src/lib/keyboard.ts`.
  interactiveWidget: 'resizes-content',
  // What a phone or an installed window has above the panel is like the page on
  // a phone, and like the menu where that stands beside the page.
  themeColor: [
    { media: '(width < 40em)', color: PAGE_COLOR },
    { media: '(width >= 40em)', color: MENU_COLOR },
  ],
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className={FONT_NAMES}>
      <body>
        <Providers>
          <AuthGate>{children}</AuthGate>
        </Providers>
      </body>
    </html>
  )
}
