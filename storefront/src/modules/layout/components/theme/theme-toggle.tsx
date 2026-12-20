"use client"

import { useEffect, useState, type MouseEvent } from "react"
import { Icon } from "@modules/common/icons/kc-icons"

type Mode = "light" | "dark"
const KEY = "kc-theme"

/** Reads the current theme from <html> (set before paint by THEME_SCRIPT). */
const current = (): Mode => (document.documentElement.classList.contains("dark") ? "dark" : "light")

type Transition = { ready: Promise<void>; finished: Promise<void> }
type Point = { x: number; y: number }

const LENGTH = 900
const POINTS = 160 // corners on the liquid edge
const FRAMES = 40 // shapes worked out per switch; the browser blends between them
const RIM_POINTS = 120
const RIM_FRAMES = 30

/** Slow start, fast middle, slow end (the same curve the circle used). */
const ease = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2)

/** Where the change starts: the point given, else the middle of the button that has focus (the switch just pressed), else the top-right corner. */
function originOf(from?: Point): Point {
  if (from) return from
  const el = document.activeElement
  if (el instanceof HTMLElement && el !== document.body) {
    const r = el.getBoundingClientRect()
    if (r.width) return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
  }
  return { x: window.innerWidth - 40, y: 40 }
}

/**
 * The liquid edge at time p (0 to 1): a round blob whose rim ripples. Three waves run round it at different speeds, so the rim never repeats;
 * they are strongest in the middle of the switch and calm down at the ends, and the blob grows a little past the far corner so that even its
 * lowest dip covers the page at the end. Going to light it shrinks (`grow` runs backwards) while the waves keep running forwards.
 */
function blob(o: Point, radius: number, p: number, toDark: boolean, extra = 0, points = POINTS): [number, number][] {
  const grow = ease(toDark ? p : 1 - p)
  const r = radius * 1.22 * grow
  const wave = 0.16 * (0.2 + 0.8 * Math.sin(Math.PI * grow))
  const out: [number, number][] = []
  for (let i = 0; i < points; i++) {
    const a = (i / points) * Math.PI * 2
    const f = 1 + wave * (0.55 * Math.sin(3 * a + 5.5 * p) + 0.3 * Math.sin(5 * a - 8 * p + 1) + 0.15 * Math.sin(2 * a + 3 * p + 2))
    const d = Math.max(0, r * f + extra)
    out.push([Math.round((o.x + Math.cos(a) * d) * 10) / 10, Math.round((o.y + Math.sin(a) * d) * 10) / 10])
  }
  return out
}

/** The rim as a ring-shaped clip: the band between `inner` and `outer` px from the liquid's edge, at time p (same waves as `blob`). */
function rim(o: Point, radius: number, p: number, toDark: boolean, inner: number, outer: number): string {
  const ring = (pts: [number, number][]) => "M" + pts.map(([x, y]) => `${x} ${y}`).join(" L") + " Z"
  return `path(evenodd, "${ring(blob(o, radius, p, toDark, outer, RIM_POINTS))} ${ring(blob(o, radius, p, toDark, inner, RIM_POINTS))}")`
}

/**
 * The glowing rim of the liquid, and a little burst at the switch: stars when night falls, sun rays at sunrise. One fixed layer with its own
 * view-transition name (`#kc-theme-fx` in globals.css), so it is drawn above both pictures of the page and is not cut by the liquid. The rim is two
 * coloured layers (a wide faint band and a thin bright one) clipped to a ring that follows the liquid's edge; applyTheme animates their clip with
 * the browser's own animations, so nothing in the page changes frame by frame (the session recorder copied every frame of an SVG rim redrawn from
 * script, and the page stuttered). `data-private` and `rr-block` keep the layer out of the recordings.
 */
function effects(o: Point, toDark: boolean) {
  const fx = document.createElement("div")
  fx.id = "kc-theme-fx"
  fx.className = "rr-block"
  fx.setAttribute("data-private", "")
  fx.setAttribute("aria-hidden", "true")
  const colour = toDark ? "224, 250, 88" : "255, 196, 72" // the brand lime at night, a warm sun in the morning
  fx.style.setProperty("--glow", colour)
  const halo = document.createElement("div")
  halo.className = "kc-theme-halo"
  const line = document.createElement("div")
  line.className = "kc-theme-line"
  fx.append(halo, line)
  const sparks: HTMLElement[] = []
  const count = toDark ? 9 : 10
  for (let i = 0; i < count; i++) {
    const s = document.createElement("span")
    s.className = toDark ? "kc-theme-star" : "kc-theme-ray"
    s.style.cssText = `left:${o.x}px;top:${o.y}px`
    fx.append(s)
    sparks.push(s)
  }
  document.body.append(fx)

  sparks.forEach((s, i) => {
    const angle = (i / count) * Math.PI * 2 + (toDark ? 0.3 : 0)
    const far = toDark ? 46 + (i % 3) * 22 : 58
    const dx = Math.cos(angle) * far
    const dy = Math.sin(angle) * far
    const turn = (angle * 180) / Math.PI + 90
    s.animate(
      toDark
        ? [
            { transform: "translate(-50%, -50%) scale(0) rotate(0deg)", opacity: 0 },
            { transform: `translate(calc(-50% + ${dx * 0.7}px), calc(-50% + ${dy * 0.7}px)) scale(1) rotate(90deg)`, opacity: 1, offset: 0.45 },
            { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(0) rotate(180deg)`, opacity: 0 },
          ]
        : [
            { transform: `translate(-50%, -50%) rotate(${turn}deg) translateY(-14px) scaleY(0)`, opacity: 0 },
            { transform: `translate(-50%, -50%) rotate(${turn}deg) translateY(-${far * 0.75}px) scaleY(1)`, opacity: 1, offset: 0.45 },
            { transform: `translate(-50%, -50%) rotate(${turn}deg) translateY(-${far}px) scaleY(0.2)`, opacity: 0 },
          ],
      { duration: 640 + (i % 3) * 60, delay: (toDark ? 0 : LENGTH - 160) + i * 18, easing: "cubic-bezier(0.16, 1, 0.3, 1)", fill: "forwards" }
    )
  })

  return { fx, halo, line }
}

/**
 * Switches the theme. With `animate` (a shopper pressed the switch) the two directions are each other's reverse: night pours out of the switch
 * like a liquid with a rippling, glowing rim (and a few stars) until it covers the page, while the light page dims; morning is the same film
 * backwards, the dark liquid drains back into the switch while the light page brightens under it, and sun rays burst when it is gone. The View
 * Transitions API takes a picture of the old page, the change is made, and the two pictures are animated (the CSS is under "theme switch" in
 * globals.css and applies only while `kc-theme-sweep` is on <html>, so it never touches another transition). A browser without the API, or a
 * shopper who asked for less motion, just gets the instant change.
 */
export function applyTheme(mode: Mode, opts: { animate?: boolean; from?: Point } = {}) {
  const el = document.documentElement
  const set = () => {
    el.classList.toggle("dark", mode === "dark")
    el.dataset.mode = mode
    // the colour of the phone's status bar: the page background in both themes (the same values as `viewport.themeColor` in app/layout.tsx)
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", mode === "dark" ? "#161E19" : "#FAF8F4")
  }
  const start = (document as Document & { startViewTransition?: (update: () => void) => Transition }).startViewTransition?.bind(document)
  if (!opts.animate || !start || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return set()

  const o = originOf(opts.from)
  const radius = Math.hypot(Math.max(o.x, window.innerWidth - o.x), Math.max(o.y, window.innerHeight - o.y))
  const toDark = mode === "dark"
  let fx: ReturnType<typeof effects> | null = null
  // the animations on the two pictures keep their end state until the switch is over, then are cancelled: a finished animation with a fill stays on
  // <html> and would play again on the next switch's pictures (that showed as a black page and a doubled picture)
  const running: Animation[] = []
  el.classList.add("kc-theme-sweep")
  el.classList.toggle("kc-theme-back", !toDark)
  const t = start(() => {
    set()
    fx = effects(o, toDark)
  })
  t.ready
    .then(() => {
      // the liquid's shape, worked out ahead for FRAMES moments (its easing is in the shapes, so the animation itself runs evenly)
      const shapes: { offset: number; clipPath: string }[] = []
      for (let i = 0; i <= FRAMES; i++) {
        shapes.push({ offset: i / FRAMES, clipPath: `polygon(${blob(o, radius, i / FRAMES, toDark).map(([x, y]) => `${x}px ${y}px`).join(", ")})` })
      }
      // the page underneath only dims (opacity over the dark backdrop; no scaling, which read as a bounce, and no filters, which are slow)
      const sunk = { opacity: 0.45 }
      const flat = { opacity: 1 }
      const timing = { duration: LENGTH, fill: "forwards" as const }
      const top = toDark ? "::view-transition-new(root)" : "::view-transition-old(root)"
      const under = toDark ? "::view-transition-old(root)" : "::view-transition-new(root)"
      const pour = el.animate(shapes, { ...timing, pseudoElement: top })
      running.push(pour)
      running.push(el.animate(toDark ? [flat, sunk] : [sunk, flat], { ...timing, easing: "cubic-bezier(0.65, 0, 0.35, 1)", pseudoElement: under }))
      // the glowing rim: the same waves, worked out ahead like the liquid and run by the browser (fewer frames: it is thin)
      if (fx) {
        const band = (inner: number, outer: number) =>
          Array.from({ length: RIM_FRAMES + 1 }, (_, i) => {
            const p = i / RIM_FRAMES
            return { offset: p, clipPath: rim(o, radius, p, toDark, inner, outer), opacity: toDark ? Math.min(1, (1 - p) / 0.25) : Math.min(1, p / 0.2) }
          })
        running.push(fx.halo.animate(band(-14, 8), timing), fx.line.animate(band(-1.5, 1.5), timing))
      }
    })
    .catch(() => {})
  t.finished.finally(() => {
    running.forEach((a) => a.cancel())
    el.classList.remove("kc-theme-sweep", "kc-theme-back")
    fx?.fx.remove()
  })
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

  const toggle = (e: MouseEvent<HTMLButtonElement>) => {
    const next: Mode = current() === "dark" ? "light" : "dark"
    const r = e.currentTarget.getBoundingClientRect()
    applyTheme(next, { animate: true, from: { x: r.left + r.width / 2, y: r.top + r.height / 2 } })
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
      <Icon name="moon" size={22} className="kc-theme-moon dark:hidden" />
      <Icon name="sun" size={22} className="kc-theme-sun hidden dark:block" />
    </button>
  )
}
