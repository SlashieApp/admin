export type BrandSurface = 'dark' | 'light'

/**
 * Official wordmark SVGs from SlashieApp/web.
 * light.svg = green mark + black wordmark (for light surfaces)
 * dark.svg  = green mark + white wordmark (for dark surfaces)
 */
export function slashieWordmarkSrc(surface: BrandSurface): string {
  return surface === 'dark'
    ? '/images/slashie-logo-dark.svg'
    : '/images/slashie-logo-light.svg'
}

export function slashieMarkSrc(): string {
  return '/images/slashie-mark.svg'
}

export function slashieFaviconSrc(): string {
  return '/images/slashie-mark.svg'
}

/** On the home screen of an iPhone, which takes no SVG and rounds the corners itself. */
export function slashieAppleIconSrc(): string {
  return '/images/app-icon-apple-180.png'
}

/*
 * `--header-bg` and `--bg` in globals.css, for what a phone or a window draws
 * round the panel. Change both.
 */
export const MENU_COLOR = '#0c1310'
export const PAGE_COLOR = '#fafafa'
