import { recordable } from "@lib/util/stats-event"
import { consent } from "./consent"

type Fn = ((...a: unknown[]) => void) & { q?: unknown[] }
type Going = Event & { destination: { url: string } }
type W = Window & { clarity?: Fn; navigation?: EventTarget }

let running = false
let resume: ReturnType<typeof setTimeout> | undefined

/** Came here by a full page load from a private page: that address is in `document.referrer`, which Clarity sends along. */
const fromPrivate = () => {
  try {
    const from = new URL(document.referrer)
    return from.origin === location.origin && !recordable(from.pathname)
  } catch {
    return false
  }
}

/**
 * Microsoft Clarity records only where the shop's own recorder may (`recordable`): never on an order, account, tracking or confirm page.
 * Its last upload on leaving a page carries the NEW address (an order id, a phone number, a confirm token), and it starts itself again
 * wherever the visitor is by then. So it is stopped before every change of address, which only the browser's `navigate` event tells (a
 * browser without it gets no Clarity), and started again here, on shop pages only. Called on every page.
 */
export function followClarity(id: string | undefined) {
  const w = window as W
  if (!id || !w.navigation || running || !consent().analytics || !recordable(location.pathname) || fromPrivate()) return
  running = true
  if (w.clarity) return w.clarity("start", {})
  w.navigation.addEventListener("navigate", (e) => {
    const bare = (url: string) => url.split("#")[0]
    if (bare((e as Going).destination.url) === bare(location.href)) return
    if (running) w.clarity?.("stop")
    running = false
    clearTimeout(resume)
    resume = setTimeout(() => followClarity(id), 250)
  })
  const clarity = function (...a: unknown[]) { (clarity.q = clarity.q || []).push(a) } as Fn
  w.clarity = clarity
  const s = document.createElement("script")
  s.async = true
  s.src = `https://www.clarity.ms/tag/${encodeURIComponent(id)}`
  document.head.appendChild(s)
}
