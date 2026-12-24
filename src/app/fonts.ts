import { Geist, Geist_Mono } from 'next/font/google'

const geist = Geist({ subsets: ['latin'], variable: '--font-geist' })
const geistMono = Geist_Mono({
  subsets: ['latin'],
  variable: '--font-geist-mono',
})

/** For `<html>`. It names the fonts that globals.css asks for. */
export const FONT_NAMES = `${geist.variable} ${geistMono.variable}`
