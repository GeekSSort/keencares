"use client"

import { startsNavigation } from "@lib/util/nav-progress"
import { usePathname } from "next/navigation"
import { useEffect, useRef, useState } from "react"

/**
 * A thin green bar across the top of the window from the moment a link to another page is tapped until that page is in.
 *
 * Why: links are prefetched only when touched or hovered (`LocalizedClientLink`, to spare the server), so on a phone the touch comes
 * about 0.1 s before the tap and the next page is not ready. Measured on the live shop (16 Dec 2026, a phone with a 4x slower CPU and a
 * mobile connection): a tap took 1.3 to 2.1 s, and for the first 0.8 to 1.7 s nothing on the screen changed, which reads as "the site is
 * slow". The bar answers the tap at once.
 *
 * It listens to clicks on the whole document (every kind of link: shop links, menu, footer, cards), starts when `startsNavigation` says
 * the click leaves for another path, and ends when the path changes. A click that turns out not to navigate (a handler stopped it) is
 * dropped after 10 s. Decorative: hidden from screen readers, which already hear Next's own page-change announcement.
 */
export default function NavProgress() {
  const pathname = usePathname()
  const [state, setState] = useState<"idle" | "loading" | "done">("idle")
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null
      if (!a || a.hasAttribute("data-opens-popup")) return // a link that opens a popup on this page (the header's sign-in) goes nowhere
      const go = startsNavigation(
        { href: a.getAttribute("href"), target: a.getAttribute("target"), download: a.hasAttribute("download"), button: e.button, modifier: e.metaKey || e.ctrlKey || e.shiftKey || e.altKey },
        { origin: location.origin, pathname: location.pathname, search: location.search }
      )
      if (!go) return
      setState("loading")
      if (timer.current) clearTimeout(timer.current)
      timer.current = setTimeout(() => setState("idle"), 10000)
    }
    document.addEventListener("click", onClick)
    return () => document.removeEventListener("click", onClick)
  }, [])

  // the new page is in: fill the bar, then let it fade
  useEffect(() => {
    setState((s) => (s === "loading" ? "done" : s))
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => setState("idle"), 400)
  }, [pathname])

  if (state === "idle") return null
  return <div aria-hidden="true" className="kc-nav-progress" data-state={state} data-testid="nav-progress" />
}
