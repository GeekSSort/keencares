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
const RIM_POINTS = 90 // corners on the rim's line (it is drawn on a canvas, so it can be lighter than the liquid)
const SLOW_FRAME_MS = 50 // a frame this slow counts against the rim
const SLOW_FRAMES_MAX = 3 // ...and the rim is dropped for the rest of the switch after this many (a slow laptop)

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

/** A computer that cannot afford the extras: 2 cores or fewer, or 2 GB of memory or less. It gets the plain liquid, with no rim, stars or rays. */
function lowEnd(): boolean {
  const nav = navigator as Navigator & { deviceMemory?: number }
  return (nav.hardwareConcurrency ?? 8) <= 2 || (nav.deviceMemory ?? 8) <= 2
}

/**
 * The glowing rim of the liquid, and a little burst at the switch: stars when night falls, sun rays at sunrise. One fixed layer with its own
 * view-transition name (`#kc-theme-fx` in globals.css), so it is drawn above both pictures of the page and is not cut by the liquid. The rim is a
 * canvas on which the liquid's edge is stroked twice (a wide faint line and a thin bright one) every frame. It used to be two full-screen layers
 * clipped to a ring-shaped `path()` that changed every frame: Chrome cannot do that on the GPU, so each frame redrew two full-screen masks on the
 * main thread, and once the liquid filled the page a slow computer drew half the frames and showed the dark page and the dimmed light page in turn
 * (measured on the live shop: 51 frames in the pour instead of 103 and a flash on 6 to 16 of them; 4 times slower CPU: 43 frames, 8 flashes; without the
 * rim: 0 flashes). The stars and rays only move and fade, which the browser does by itself. `data-private` and `rr-block` keep the layer out of the
 * recordings. With `rim` false (a computer that cannot afford it) only the stars and rays are made.
 */
function effects(o: Point, toDark: boolean, rim: boolean, extras: boolean) {
  const fx = document.createElement("div")
  fx.id = "kc-theme-fx"
  fx.className = "rr-block"
  fx.setAttribute("data-private", "")
  fx.setAttribute("aria-hidden", "true")
  const colour = toDark ? "224, 250, 88" : "255, 196, 72" // the brand lime at night, a warm sun in the morning
  let canvas: HTMLCanvasElement | null = null
  if (rim) {
    canvas = document.createElement("canvas")
    canvas.className = "kc-theme-rim"
    canvas.width = window.innerWidth // one canvas pixel per CSS pixel, whatever the screen's density: the glow is soft, and a dense screen would cost 4 times as much
    canvas.height = window.innerHeight
    fx.append(canvas)
  }
  const sparks: HTMLElement[] = []
  const count = extras ? (toDark ? 9 : 10) : 0
  for (let i = 0; i < count; i++) {
    const s = document.createElement("span")
    s.className = toDark ? "kc-theme-star" : "kc-theme-ray"
    s.style.cssText = `left:${o.x}px;top:${o.y}px`
    s.style.setProperty("--glow", colour)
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

  return { fx, canvas, colour }
}

/**
 * Draws the rim on its canvas, frame after frame, from the liquid's own animation (`pour.currentTime`, so the two never drift apart), until the
 * liquid is done. Watches its own speed: after SLOW_FRAMES_MAX frames slower than SLOW_FRAME_MS it clears the canvas and stops, so a computer
 * that cannot keep up gets the plain liquid instead of a stutter. Returns a function that stops it.
 */
function drawRim(canvas: HTMLCanvasElement, colour: string, pour: Animation, o: Point, radius: number, toDark: boolean) {
  const ctx = canvas.getContext("2d")
  if (!ctx) return () => {}
  let raf = 0
  let last = 0
  let slow = 0
  const stop = () => {
    cancelAnimationFrame(raf)
    ctx.clearRect(0, 0, canvas.width, canvas.height)
  }
  const frame = (now: number) => {
    if (last && now - last > SLOW_FRAME_MS && ++slow >= SLOW_FRAMES_MAX) return stop()
    last = now
    const p = Math.min(1, Math.max(0, Number(pour.currentTime ?? 0) / LENGTH))
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    const fade = toDark ? Math.min(1, (1 - p) / 0.25) : Math.min(1, p / 0.2)
    if (fade > 0.01 && p < 1) {
      const edge = blob(o, radius, p, toDark, 0, RIM_POINTS)
      ctx.beginPath()
      edge.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
      ctx.closePath()
      ctx.lineJoin = "round"
      ctx.strokeStyle = `rgba(${colour}, ${0.24 * fade})`
      ctx.lineWidth = 22
      ctx.stroke()
      ctx.strokeStyle = `rgba(${colour}, ${0.95 * fade})`
      ctx.lineWidth = 3
      ctx.stroke()
    }
    if (p < 1) raf = requestAnimationFrame(frame)
  }
  raf = requestAnimationFrame(frame)
  return stop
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
  const cheap = lowEnd() // 2 cores or fewer, or 2 GB or less: the plain liquid, nothing added
  let stopRim = () => {}
  // the animations on the two pictures keep their end state until the switch is over, then are cancelled: a finished animation with a fill stays on
  // <html> and would play again on the next switch's pictures (that showed as a black page and a doubled picture)
  const running: Animation[] = []
  el.classList.add("kc-theme-sweep")
  el.classList.toggle("kc-theme-back", !toDark)
  const t = start(() => {
    set()
    fx = cheap ? null : effects(o, toDark, true, true)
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
      // the glowing rim, drawn frame by frame on a canvas from the liquid's own time (and dropped by itself on a computer that cannot keep up)
      if (fx?.canvas) stopRim = drawRim(fx.canvas, fx.colour, pour, o, radius, toDark)
    })
    .catch(() => {})
  t.finished.finally(() => {
    stopRim()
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
