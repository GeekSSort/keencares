"use client"

import { useEffect, useRef, useState } from "react"
import { useT } from "@lib/i18n/client"

// Horizontal product rail: swipe on touch, drag with the mouse, or use the arrows.
export default function Carousel({
  children,
  tone = "light",
  label,
  header,
  autoplay = false,
}: {
  children: React.ReactNode
  tone?: "light" | "dark"
  label: string
  header?: React.ReactNode
  /** advance one card every few seconds; pauses on hover / focus / touch and while off-screen */
  autoplay?: boolean
}) {
  const t = useT()
  const track = useRef<HTMLUListElement>(null)
  const drag = useRef<{ x: number; left: number; moved: boolean } | null>(null)
  const [edges, setEdges] = useState({ start: true, end: false })

  const update = () => {
    const el = track.current
    if (!el) return
    setEdges({
      start: el.scrollLeft < 8,
      end: el.scrollLeft + el.clientWidth > el.scrollWidth - 8,
    })
  }

  useEffect(() => {
    update()
    window.addEventListener("resize", update)
    return () => window.removeEventListener("resize", update)
  }, [])

  const held = useRef(false)
  const visible = useRef(false)
  const releaseTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useEffect(() => {
    const el = track.current
    if (!autoplay || !el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const io = new IntersectionObserver(([e]) => (visible.current = e.isIntersecting), { threshold: 0.3 })
    io.observe(el)
    const id = setInterval(() => {
      if (held.current || !visible.current) return
      if (el.scrollLeft + el.clientWidth > el.scrollWidth - 8) return el.scrollTo({ left: 0, behavior: "smooth" })
      const [a, b] = [el.children[0] as HTMLElement, el.children[1] as HTMLElement]
      el.scrollBy({ left: b ? b.offsetLeft - a.offsetLeft : a.offsetWidth, behavior: "smooth" })
    }, 3200)
    return () => {
      io.disconnect()
      clearInterval(id)
      clearTimeout(releaseTimer.current)
    }
  }, [autoplay])

  const hold = (on: boolean) => (held.current = on)

  const page = (dir: 1 | -1) => {
    const el = track.current
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.85, behavior: "smooth" })
  }

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse" || !track.current) return
    drag.current = { x: e.clientX, left: track.current.scrollLeft, moved: false }
  }
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current
    const el = track.current
    if (!d || !el) return
    const dx = e.clientX - d.x
    if (Math.abs(dx) > 4) {
      d.moved = true
      el.style.scrollSnapType = "none"
      el.style.cursor = "grabbing"
    }
    el.scrollLeft = d.left - dx
  }
  const endDrag = () => {
    const el = track.current
    if (el) {
      el.style.scrollSnapType = ""
      el.style.cursor = ""
    }
    // keep `moved` until the click event has been swallowed
    setTimeout(() => (drag.current = null), 0)
  }
  const onClickCapture = (e: React.MouseEvent) => {
    if (drag.current?.moved) {
      e.preventDefault()
      e.stopPropagation()
    }
  }

  const btn =
    tone === "dark"
      ? "border-blk-lime text-blk-lime hover:bg-blk-lime hover:text-blk-ink"
      : "border-blk-ink text-blk-ink hover:bg-blk-ink hover:text-white"

  return (
    <div
      role="region"
      aria-label={label}
      onPointerEnter={(e) => e.pointerType === "mouse" && hold(true)}
      onPointerLeave={(e) => e.pointerType === "mouse" && hold(false)}
      onFocusCapture={() => hold(true)}
      onBlurCapture={() => hold(false)}
      onTouchStart={() => {
        hold(true)
        clearTimeout(releaseTimer.current)
        releaseTimer.current = setTimeout(() => hold(false), 8000)
      }}
    >
      {header && <div className="flex items-end justify-between gap-6 mb-7 small:mb-9">
      <div className="min-w-0">{header}</div>
      <div className="hidden small:flex shrink-0 gap-2">
        {([-1, 1] as const).map((dir) => (
          <button
            key={dir}
            type="button"
            onClick={() => page(dir)}
            disabled={dir === -1 ? edges.start : edges.end}
            aria-label={dir === -1 ? t("Previous products", "আগের পণ্য") : t("Next products", "পরের পণ্য")}
            className={`flex h-12 w-12 items-center justify-center rounded-full border-2 transition-colors disabled:opacity-30 disabled:pointer-events-none ${btn}`}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden className={dir === -1 ? "rotate-180" : ""}>
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
          </button>
        ))}
      </div>
      </div>}
      <ul
        ref={track}
        onScroll={update}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerLeave={endDrag}
        onClickCapture={onClickCapture}
        onDragStart={(e) => e.preventDefault()}
        className="-mx-4 px-4 xsmall:-mx-6 xsmall:px-6 flex gap-4 small:gap-6 overflow-x-auto no-scrollbar snap-x snap-mandatory scroll-px-4 xsmall:scroll-px-6 cursor-grab select-none"
      >
        {children}
      </ul>
    </div>
  )
}
