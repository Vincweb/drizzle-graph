import type { Strings } from '../i18n'

/** The keys the graph answers to. Listed under the graph, and on the welcome page. */
export const SHORTCUTS: [keys: string, what: keyof Strings['shortcuts']][] = [
  ['↑ ↓', 'move'],
  ['↵', 'open'],
  ['/', 'filter'],
  ['h', 'head'],
  ['c', 'check'],
  ['esc', 'close'],
]
