"use client"

import { useEffect, useState, type ReactNode } from "react"

type Heading = { id: string; text: string }

/**
 * The reader's left rail: how far through the article you are, the contents list that follows the scroll, and a slot for a card.
 * `target` is the id of the element that holds the article text. A thin bar across the top of the screen shows the same progress
 * where the rail is hidden (phones and tablets).
 */
export default function ReadingRail({
  target,
  headings,
  minutes,
  contentsLabel,
  children,
}: {
  target: string
  headings: Heading[]
  minutes: string
  contentsLabel: string
  children?: ReactNode
}) {
  const [progress, setProgress] = useState(0)
  const [active, setActive] = useState("")

  useEffect(() => {
    const body = document.getElementById(target)
    if (!body) return
    let frame = 0
    const update = () => {
      frame = 0
      const r = body.getBoundingClientRect()
      setProgress(Math.max(0, Math.min(1, (innerHeight * 0.25 - r.top) / Math.max(1, r.height - innerHeight * 0.5))))
      let current = ""
      for (const h of headings) {
        const el = document.getElementById(h.id)
        if (el && el.getBoundingClientRect().top < 180) current = h.id
      }
      setActive(current)
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    addEventListener("scroll", schedule, { passive: true })
    addEventListener("resize", schedule, { passive: true })
    update()
    return () => {
      removeEventListener("scroll", schedule)
      removeEventListener("resize", schedule)
      if (frame) cancelAnimationFrame(frame)
    }
  }, [target, headings])

  const bar = { transform: `scaleX(${progress})` }
  return (
    <>
      <div aria-hidden className="pointer-events-none fixed inset-x-0 top-0 z-[60] h-[4px] small:hidden">
        <span className="block h-full origin-left bg-blk-green" style={bar} />
      </div>
      <aside className="hidden small:block">
        <div className="flex flex-col gap-6 small:sticky small:top-40 small:max-h-[calc(100dvh-11rem)]">
          <div>
            <p className="mb-2 text-[14px] font-bold">{minutes}</p>
            <div aria-hidden className="h-1.5 overflow-hidden rounded-full bg-blk-ink/10">
              <span className="block h-full origin-left rounded-full bg-blk-green" style={bar} />
            </div>
          </div>
          {headings.length >= 2 && (
            <nav aria-label={contentsLabel} className="min-h-0 overflow-y-auto overscroll-contain pr-1">
              <p className="mb-3 text-[14px] font-bold uppercase tracking-wide text-blk-leaf">{contentsLabel}</p>
              <ol className="border-l-2 border-blk-ink/15">
                {headings.map((h) => (
                  <li key={h.id}>
                    <a
                      href={`#${h.id}`}
                      aria-current={active === h.id ? "location" : undefined}
                      className={`-ml-[2px] block border-l-2 py-1.5 pl-3 text-[14px] leading-snug transition-colors ${
                        active === h.id ? "border-blk-green font-bold text-blk-ink" : "border-transparent text-blk-ink/70 hover:text-blk-ink"
                      }`}
                    >
                      {h.text}
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          )}
          {children}
        </div>
      </aside>
    </>
  )
}
