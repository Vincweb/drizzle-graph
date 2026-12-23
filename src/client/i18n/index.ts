import { createPreference } from '../preference'
import { LANG_KEY, langOf } from '../settings'
import { en } from './en'
import { fr } from './fr'

export type { Strings } from './en'

const STRINGS = { en, fr }

export const { set: setLang, use: useLang } = createPreference({
  key: LANG_KEY,
  read: (saved) => langOf(saved, navigator.language),
  apply: (lang) => {
    document.documentElement.lang = lang
  },
})

/** The page's text in the current language; re-renders the caller when it changes. */
export const useT = () => STRINGS[useLang()]
