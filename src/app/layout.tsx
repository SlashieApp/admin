import type { Metadata, Viewport } from 'next'
import { Inter, Plus_Jakarta_Sans } from 'next/font/google'

import { AuthGate } from '@/components/AuthGate'
import { Providers } from '@/app/providers'
import { slashieFaviconSrc } from '@/lib/brand'

import './globals.css'

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
})

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-display',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'Slashie Admin',
  description: 'Private Slashie ops admin — dashboard, tasks, users, reports, feedback, announcements, AI agent, AI keys.',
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
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${jakarta.variable}`}>
      <body className={inter.className}>
        <Providers>
          <AuthGate>{children}</AuthGate>
        </Providers>
      </body>
    </html>
  )
}
