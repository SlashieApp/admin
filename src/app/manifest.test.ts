import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import { MENU_COLOR, PAGE_COLOR, slashieAppleIconSrc } from '@/lib/brand'
import { pngSize } from '@/lib/pngSize.testing'

import manifest from './manifest'

const size = (publicPath: string) => {
  const { width, height } = pngSize(publicPath)
  return `${width}x${height}`
}

describe('the web manifest', () => {
  it('opens on Home, without the bars of a browser', () => {
    expect(manifest()).toMatchObject({
      name: 'Slashie Admin',
      start_url: '/dashboard',
      scope: '/',
      display: 'standalone',
    })
  })

  it('has the colours of the menu and the page', () => {
    const css = readFileSync('src/app/globals.css', 'utf8')
    expect(css).toContain(`--header-bg: ${MENU_COLOR};`)
    expect(css).toContain(`--bg: ${PAGE_COLOR};`)
    expect(manifest()).toMatchObject({
      theme_color: MENU_COLOR,
      background_color: PAGE_COLOR,
    })
  })

  it('names icons that are there, at the size it says, for every shape', () => {
    const icons = manifest().icons ?? []
    expect(icons.map((icon) => size(icon.src))).toEqual(
      icons.map((icon) => icon.sizes),
    )
    expect(icons.map((icon) => [icon.sizes, icon.purpose ?? 'any'])).toEqual([
      ['192x192', 'any'],
      ['512x512', 'any'],
      ['192x192', 'maskable'],
      ['512x512', 'maskable'],
    ])
  })

  it('has a picture for an iPhone, which takes no SVG', () => {
    expect(size(slashieAppleIconSrc())).toBe('180x180')
  })
})
