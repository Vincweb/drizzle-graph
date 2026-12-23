import { createPreference } from './preference'
import { THEME_KEY, themeOf } from './settings'

/**
 * A forced theme is an attribute on `<html>` that the stylesheet reads, already set by
 * `index.html` when the page loads. Without it the page follows the system, live, with nothing
 * here to listen to.
 */
export const { set: setTheme, use: useTheme } = createPreference({
  key: THEME_KEY,
  read: themeOf,
  apply: (theme) => {
    if (theme === 'system') delete document.documentElement.dataset.theme
    else document.documentElement.dataset.theme = theme
  },
})
