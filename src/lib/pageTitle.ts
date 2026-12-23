const SITE = 'Slashie Admin'

/** For `metadata.title` in the layout: each page gives its own words. */
export const PAGE_TITLES = { default: SITE, template: `%s · ${SITE}` }

export function pageTitle(name: string): string {
  return PAGE_TITLES.template.replace('%s', () => name)
}
