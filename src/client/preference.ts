import { useSyncExternalStore } from 'react'

/**
 * One choice for the whole page, remembered in this browser. It is kept at module level like the
 * route, so every component reads the same value, and it follows the other tabs: a graph open
 * beside another one should not stay in the other theme.
 */
export const createPreference = <T extends string>({
  key,
  read,
  apply,
}: {
  key: string
  /** The choice a stored value stands for, null being nothing stored. */
  read: (saved: string | null) => T
  /** What the choice changes outside React: an attribute on `<html>`. */
  apply: (value: T) => void
}) => {
  const stored = () => {
    try {
      return localStorage.getItem(key)
    } catch {
      // Storage can be off; what `read` makes of nothing is a fine default.
      return null
    }
  }

  let value = read(stored())
  apply(value)
  const listeners = new Set<() => void>()

  const change = (next: T) => {
    if (next === value) return
    value = next
    apply(next)
    for (const listener of listeners) listener()
  }

  // Only fires for what another tab wrote. A null key is that tab clearing everything.
  window.addEventListener('storage', (event) => {
    if (event.key === key || event.key === null) change(read(stored()))
  })

  const subscribe = (listener: () => void) => {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  }

  return {
    set: (next: T) => {
      change(next)
      try {
        localStorage.setItem(key, next)
      } catch {
        // Not remembering the choice is the only consequence.
      }
    },
    use: () => useSyncExternalStore(subscribe, () => value),
  }
}
