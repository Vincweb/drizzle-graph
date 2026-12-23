/**
 * The two choices the page keeps: how it is lit and which language it speaks. Only what they mean
 * lives here, with nothing of the browser in it, so the tests can read it.
 */

/** How the page is lit: as the system says, or one way whatever it says. */
export type Theme = 'system' | 'light' | 'dark'
export const THEMES: Theme[] = ['system', 'light', 'dark']

export type Lang = 'en' | 'fr'
export const LANGS: Lang[] = ['en', 'fr']

/** Where each is kept in this browser. `index.html` reads the first one before the page. */
export const THEME_KEY = 'drizzle-graph.theme'
export const LANG_KEY = 'drizzle-graph.lang'

/** The theme a stored value stands for: anything but a forced one follows the system. */
export const themeOf = (saved: string | null): Theme =>
  saved === 'light' || saved === 'dark' ? saved : 'system'

/** What was chosen last time, else what the browser speaks, else English. */
export const langOf = (saved: string | null, spoken: string | undefined): Lang => {
  if (saved === 'en' || saved === 'fr') return saved
  return /^fr\b/i.test(spoken ?? '') ? 'fr' : 'en'
}
