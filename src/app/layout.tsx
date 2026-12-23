import type { Metadata, Viewport } from 'next'
import { Geist, Geist_Mono } from 'next/font/google'

import { AuthGate } from '@/components/AuthGate'
import { Providers } from '@/app/providers'
import { slashieFaviconSrc } from '@/lib/brand'
import { PAGE_TITLES } from '@/lib/pageTitle'

import './globals.css'

const geist = Geist({ subsets: ['latin'], variable: '--font-geist' })
const geistMono = Geist_Mono({
  subsets: ['latin'],
  variable: '--font-geist-mono',
})

export const metadata: Metadata = {
  title: PAGE_TITLES,
  description: 'Where the Slashie team runs Slashie. Private.',
  robots: { index: false, follow: false },
  icons: {
    icon: [{ url: slashieFaviconSrc(), type: 'image/svg+xml' }],
    shortcut: slashieFaviconSrc(),
    apple: slashieFaviconSrc(),
  },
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
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className={`${geist.variable} ${geistMono.variable}`}>
      <body>
        <Providers>
          <AuthGate>{children}</AuthGate>
        </Providers>
      </body>
    </html>
  )
}
