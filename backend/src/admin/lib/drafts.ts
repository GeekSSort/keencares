import { useSyncExternalStore } from "react"

/**
 * What was typed on a Shop settings screen and not saved yet. Leaving the screen used to throw it away without a word, and the owner
 * thought it had changed: it is kept until Save (or until the page is reloaded), and the list says "Not saved yet".
 * It is one login's: a new password still on screen must not be there for whoever signs in next, so reaching the sign-in page empties it
 * (a computer's Log out changes the page without reloading it).
 */
const drafts = new Map<string, Record<string, unknown>>()
const listeners = new Set<() => void>()
const NONE: Record<string, never> = {}
let version = 0
const changed = () => { version++; listeners.forEach((l) => l()) }
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l) } }

if (typeof window !== "undefined") {
  setInterval(() => {
    if (drafts.size && /\/(login|invite|reset-password)/.test(window.location.pathname)) {
      drafts.clear()
      changed()
    }
  }, 300)
}

export function useDraft<T extends object>(key: string): [Partial<T>, (next: Partial<T>) => void] {
  const draft = useSyncExternalStore(subscribe, () => (drafts.get(key) ?? NONE) as Partial<T>)
  const set = (next: Partial<T>) => {
    if (Object.keys(next).length) drafts.set(key, next as Record<string, unknown>)
    else drafts.delete(key)
    changed()
  }
  return [draft, set]
}

/** For the list: which screens hold something unsaved. */
export function useUnsaved(): (key: string) => boolean {
  useSyncExternalStore(subscribe, () => version)
  return (key) => drafts.has(key)
}
