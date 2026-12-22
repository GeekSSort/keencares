import { useSyncExternalStore } from 'react'

/** Whether the opening's curtain (`components/opening.tsx`) has started to rise, so a first screen can play its own entrance when it is seen, not behind it. */
let up = false
const heard = new Set<() => void>()
const listen = (f: () => void) => { heard.add(f); return () => { heard.delete(f) } }
export const curtainUp = () => { up = true; heard.forEach((f) => f()) }
export const useCurtainUp = () => useSyncExternalStore(listen, () => up, () => true)
