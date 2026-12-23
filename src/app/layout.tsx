import type { Metadata, Viewport } from 'next'
import { Geist, Geist_Mono } from 'next/font/google'

import { AuthGate } from '@/components/AuthGate'
import { Providers } from '@/app/providers'
import { slashieFaviconSrc } from '@/lib/brand'

import './globals.css'

const geist = Geist({ subsets: ['latin'], variable: '--font-geist' })
const geistMono = Geist_Mono({
  subsets: ['latin'],
  variable: '--font-geist-mono',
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
    <html lang="en" className={`${geist.variable} ${geistMono.variable}`}>
      <body>
        <Providers>
          <AuthGate>{children}</AuthGate>
        </Providers>
      </body>
    </html>
  )
}
