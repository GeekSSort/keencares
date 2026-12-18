import { searchTerm } from "./stats-event"

/** Events for Umami, the shop's own visitor statistics. Does nothing when it is switched off. */
type Data = Record<string, unknown>
type W = Window & { umami?: { track: (name: string, data?: Data) => void } }

// its script has no queue of its own, so a step taken before it has arrived waits here
const waiting: [string, Data | undefined][] = []

export function stat(name: string, data?: Data) {
  const w = window as W
  if (w.umami) w.umami.track(name, data)
  else if (waiting.length < 20) waiting.push([name, data])
}

/** Sends what was waiting; called when the script has loaded. */
export function statsReady() {
  waiting.splice(0).forEach(([name, data]) => (window as W).umami?.track(name, data))
}

let typing: ReturnType<typeof setTimeout> | undefined

/** The search box answers every letter: only the word the shopper stopped on is counted. */
export function statSearch(q: string, results: number) {
  clearTimeout(typing)
  typing = setTimeout(() => {
    const term = searchTerm(q)
    if (term) stat(results ? "search" : "search-no-result", { term, results })
  }, 1500)
}
