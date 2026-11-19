"use client"

import { useT } from "@lib/i18n/client"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Image from "next/image"
import { useCallback, useEffect, useRef, useState } from "react"

/** One slide of the desktop hero (Figma "KeenCares — Home", frame Hero): a pale banner, words on the left, products on a white disc. */
export type HeroSlide = {
  key: string
  /** the white pill above the headline */
  kicker: string
  lines: string[]
  sub: string
  href: string
  cta: string
  bg: string
  images: string[]
  /** one finished picture for the right side (the Figma artwork, disc included) instead of product photos */
  image?: string
}

const DURATION = 6500

const Arrow = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
)

export default function HomeHero({ slides }: { slides: HeroSlide[] }) {
  const tr = useT()
  const [i, setI] = useState(0)
  const [paused, setPaused] = useState(false)
  const [reduced, setReduced] = useState(false)
  const [moved, setMoved] = useState(false)
  const swipe = useRef<{ x: number; y: number } | null>(null)
  const total = slides.length

  useEffect(() => setReduced(window.matchMedia("(prefers-reduced-motion: reduce)").matches), [])
  useEffect(() => { if (i !== 0) setMoved(true) }, [i])

  const go = useCallback((d: 1 | -1) => setI((n) => (n + d + total) % total), [total])
  // slides move on by themselves; a pointer on the banner or keyboard focus inside it holds the current one
  useEffect(() => {
    if (paused || reduced || total < 2) return
    const id = setTimeout(() => go(1), DURATION)
    return () => clearTimeout(id)
  }, [i, paused, reduced, go, total])

  if (!total) return null
  const s = slides[Math.min(i, total - 1)]
  const anim = moved ? "motion-safe:animate-kc-fade-up" : ""

  return (
    <section aria-label={tr("Featured", "বাছাই করা")} className="kc-light mx-auto w-full max-w-[1440px] px-6 pb-6 pt-4">
      <div
        aria-roledescription="carousel"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") go(1)
          if (e.key === "ArrowLeft") go(-1)
        }}
        onPointerEnter={() => setPaused(true)}
        onPointerLeave={() => setPaused(false)}
        onFocusCapture={() => setPaused(true)}
        onBlurCapture={() => setPaused(false)}
        onTouchStart={(e) => (swipe.current = { x: e.touches[0].clientX, y: e.touches[0].clientY })}
        onTouchEnd={(e) => {
          const st = swipe.current
          swipe.current = null
          if (!st) return
          const dx = e.changedTouches[0].clientX - st.x
          const dy = e.changedTouches[0].clientY - st.y
          if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4) go(dx < 0 ? 1 : -1)
        }}
        className="relative isolate flex h-[512px] items-center overflow-hidden rounded-[36px] px-16 text-[#10261a] outline-none transition-colors duration-700 ease-out focus-visible:ring-4 focus-visible:ring-[#0f3a22]/40"
        style={{ background: s.bg }}
      >
        {/* words */}
        <div key={s.key} className="relative z-10 flex max-w-[52%] flex-col items-start gap-6" aria-live="polite">
          <span className={`inline-flex rounded-full bg-white px-3.5 py-1 text-[14px] font-semibold leading-5 ${anim}`}>{s.kicker}</span>
          {/* not an <h1>: the phone hero carries the page's one <h1>; this is the same title for wide screens */}
          <p role="heading" aria-level={1} className={`kc-head text-[clamp(64px,7.2vw,104px)] leading-[0.923] tracking-[-0.5px] text-[#0f3a22] ${anim}`}>
            {s.lines.map((line, n) => (
              <span key={n} className="block">{line}</span>
            ))}
          </p>
          {s.sub && <p className={`line-clamp-2 text-[22px] font-medium leading-8 ${anim}`} style={{ animationDelay: "0.08s" }}>{s.sub}</p>}
          <LocalizedClientLink
            href={s.href}
            className={`group/cta inline-flex h-[60px] items-center gap-3.5 rounded-full bg-[#0f3a22] py-2.5 pl-6 pr-2.5 text-[20px] font-semibold leading-6 text-white transition-transform hover:-translate-y-0.5 active:translate-y-0.5 ${anim}`}
            style={{ animationDelay: "0.14s" }}
          >
            {s.cta}
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#ddf55c] text-[#10261a] transition-transform duration-300 group-hover/cta:-rotate-45">
              <Arrow />
            </span>
          </LocalizedClientLink>
          {total > 1 && (
            <div role="tablist" aria-label={tr("Choose a slide", "স্লাইড বেছে নিন")} className="flex items-center gap-2">
              {slides.map((x, n) => (
                <button
                  key={x.key}
                  type="button"
                  role="tab"
                  aria-selected={n === i}
                  aria-label={x.lines.join(" ")}
                  onClick={() => setI(n)}
                  className="flex h-6 items-center"
                >
                  <span className={`block h-2.5 rounded-[5px] transition-all duration-300 ${n === i ? "w-7 bg-[#0f3a22]" : "w-2.5 bg-white hover:bg-[#0f3a22]/40"}`} />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* products on a white disc */}
        {s.image ? (
          <div key={`${s.key}-v`} aria-hidden className={`absolute bottom-1 right-16 top-1 w-[min(520px,42%)] ${moved ? "motion-safe:animate-kc-fade-up" : ""}`}>
            <Image src={s.image} alt="" fill sizes="520px" priority={i === 0} className="object-contain object-bottom" />
          </div>
        ) : (
        <div key={`${s.key}-v`} aria-hidden className="absolute bottom-0 right-16 top-0 w-[min(520px,42%)]">
          <span className="absolute left-1/2 top-[6px] aspect-square w-full -translate-x-1/2 rounded-full bg-white" />
          <div className={`absolute inset-x-0 bottom-[52px] flex items-end justify-center ${moved ? "motion-safe:animate-kc-pop" : ""}`}>
            {s.images.slice(0, 3).map((src, n) => (
              <span
                key={src + n}
                className={`relative shrink-0 ${n === 1 ? "z-10 -mx-4 h-[340px] w-[44%]" : "h-[300px] w-[36%]"}`}
              >
                <Image src={src} alt="" fill sizes="240px" priority={i === 0} className="object-contain object-bottom mix-blend-multiply" />
              </span>
            ))}
          </div>
        </div>
        )}
      </div>
    </section>
  )
}
