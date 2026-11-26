"use client"

import { useEffect, useState } from "react"

type Mode = "light" | "dark"
const KEY = "kc-theme"

/** Reads the current theme from <html> (set before paint by THEME_SCRIPT). */
const current = (): Mode => (document.documentElement.classList.contains("dark") ? "dark" : "light")

type Transition = { ready: Promise<void>; finished: Promise<void> }

/**
 * Switches the theme. With `animate` (a shopper pressed the switch) the new look sweeps in from the left edge across the page, in both directions:
 * the View Transitions API takes a picture of the old page, the change is made, and the picture of the new page is revealed with a clip-path wipe
 * (the CSS that switches the default cross-fade off is under "theme switch" in globals.css and applies only while `kc-theme-sweep` is on <html>, so
 * it never touches another transition). A browser without the API, or a shopper who asked for less motion, just gets the instant change.
 */
export function applyTheme(mode: Mode, opts: { animate?: boolean } = {}) {
  const el = document.documentElement
  const set = () => {
    el.classList.toggle("dark", mode === "dark")
    el.dataset.mode = mode
    // the colour of the phone's status bar: the page background in both themes (the same values as `viewport.themeColor` in app/layout.tsx)
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", mode === "dark" ? "#161E19" : "#FAF8F4")
  }
  const start = (document as Document & { startViewTransition?: (update: () => void) => Transition }).startViewTransition?.bind(document)
  if (!opts.animate || !start || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return set()
  el.classList.add("kc-theme-sweep")
  const t = start(set)
  t.ready
    .then(() => el.animate({ clipPath: ["inset(0 100% 0 0)", "inset(0 0 0 0)"] }, { duration: 650, easing: "cubic-bezier(0.65, 0, 0.35, 1)", pseudoElement: "::view-transition-new(root)" }))
    .catch(() => {})
  t.finished.finally(() => el.classList.remove("kc-theme-sweep"))
}

/** Sun / moon switch. The default is light, whatever the device says; a tap remembers the choice (the phone menu can switch on "follow the device"). */
export default function ThemeToggle({ className = "" }: { className?: string }) {
  const [mode, setMode] = useState<Mode | null>(null)

  useEffect(() => {
    setMode(current())
    // follow the device only for a shopper who asked for that (the phone menu's "Use device setting" saves "device")
    const mq = window.matchMedia("(prefers-color-scheme: dark)")
    const onChange = () => {
      let saved: string | null = null
      try { saved = localStorage.getItem(KEY) } catch {}
      if (saved !== "device") return
      const next = mq.matches ? "dark" : "light"
      applyTheme(next)
      setMode(next)
    }
    mq.addEventListener("change", onChange)
    return () => mq.removeEventListener("change", onChange)
  }, [])

  const toggle = () => {
    const next: Mode = current() === "dark" ? "light" : "dark"
    applyTheme(next, { animate: true })
    try { localStorage.setItem(KEY, next) } catch {}
    setMode(next)
  }

  const dark = mode === "dark"
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      aria-pressed={dark}
      title={dark ? "Light mode" : "Dark mode"}
      className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-blk-ink/15 text-blk-ink transition-colors hover:border-blk-ink active:scale-95 ${className}`}
    >
      {/* both glyphs render; CSS shows the right one so the server markup never mismatches */}
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="transition-transform duration-500 [transition-timing-function:cubic-bezier(0.16,1,0.3,1)] dark:hidden">
        <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" />
      </svg>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="hidden dark:block">
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
      </svg>
    </button>
  )
}
