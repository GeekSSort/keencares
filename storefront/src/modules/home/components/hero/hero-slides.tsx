"use client"

import { CategoryTheme } from "@lib/util/category-theme"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Image from "next/image"
import { useCallback, useEffect, useState } from "react"

export type Slide = {
  key: string
  label: string
  lines: string[]
  sub: string
  cta: { label: string; href: string }
  theme: CategoryTheme
  products: { handle: string; title: string; thumbnail: string; price?: string }[]
}

const DURATION = 6500

// Where the three product stickers sit inside the right-hand stage
const STICKERS = [
  "left-[4%] top-[8%] w-[54%] rotate-[-6deg] z-10",
  "right-[2%] top-[2%] w-[40%] rotate-[8deg]",
  "right-[10%] bottom-[2%] w-[46%] rotate-[-3deg] z-20",
]

export default function HeroSlides({ slides }: { slides: Slide[] }) {
  const [i, setI] = useState(0)
  const [paused, setPaused] = useState(false)
  const [reduced, setReduced] = useState(false)
  const slide = slides[i]
  const t = slide.theme

  useEffect(() => {
    setReduced(window.matchMedia("(prefers-reduced-motion: reduce)").matches)
  }, [])

  const next = useCallback(() => setI((n) => (n + 1) % slides.length), [slides.length])

  // Auto-advance (not for reduced-motion users, and paused while hovered/focused)
  useEffect(() => {
    if (paused || reduced || slides.length < 2) return
    const id = setTimeout(next, DURATION)
    return () => clearTimeout(id)
  }, [i, paused, reduced, next, slides.length])

  const dark = t.fg === "#FFFFFF"

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Featured"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
      className="relative overflow-hidden transition-colors duration-700 ease-out"
      style={{ background: t.bg, color: t.fg }}
    >
      <div className="content-container grid grid-cols-1 small:grid-cols-12 items-center gap-8 pt-10 pb-6 small:pt-16 small:pb-10 min-h-[620px] small:min-h-[640px]">
        {/* Words */}
        <div key={slide.key} className="small:col-span-7 relative z-10" aria-live="polite">
          <h1 className={`kc-shout ${/[\u0980-\u09FF]/.test(slide.lines[0]) ? "kc-bn" : ""} text-[68px] xsmall:text-[88px] small:text-[112px] medium:text-[136px]`}>
            {slide.lines.map((line, n) => (
              <span key={n} className="block overflow-hidden pt-[0.14em] -mt-[0.14em] pb-[0.08em]">
                <span className="block motion-safe:animate-kc-line-up" style={{ animationDelay: `${0.06 + n * 0.1}s` }}>
                  {line}
                </span>
              </span>
            ))}
          </h1>
          {slide.sub && (
            <p className="mt-6 max-w-[30rem] text-[17px] small:text-[19px] leading-relaxed opacity-85 motion-safe:animate-kc-fade-up" style={{ animationDelay: "0.3s" }}>
              {slide.sub}
            </p>
          )}
          <div className="mt-8 flex flex-wrap gap-3 motion-safe:animate-kc-fade-up" style={{ animationDelay: "0.4s" }}>
            <LocalizedClientLink
              href={slide.cta.href}
              className="inline-flex h-14 items-center gap-2 rounded-full bg-blk-ink px-8 text-[16px] font-bold text-white shadow-[4px_4px_0_rgba(0,0,0,0.25)] transition-transform hover:-translate-y-0.5"
            >
              {slide.cta.label} <span aria-hidden>→</span>
            </LocalizedClientLink>
            <LocalizedClientLink
              href="/store"
              className={`inline-flex h-14 items-center rounded-full border-2 px-7 text-[16px] font-bold transition-colors ${
                dark ? "border-white hover:bg-white hover:text-blk-ink" : "border-blk-ink hover:bg-blk-ink hover:text-white"
              }`}
            >
              Browse all
            </LocalizedClientLink>
          </div>
        </div>

        {/* Product stickers */}
        <div className="small:col-span-5 relative h-[320px] xsmall:h-[380px] small:h-[520px]">
          {slide.products.map((p, n) => (
            <LocalizedClientLink
              key={`${slide.key}-${p.handle}`}
              href={`/products/${p.handle}`}
              aria-label={`${p.title}${p.price ? `, ${p.price}` : ""}`}
              className={`group absolute ${STICKERS[n]}`}
            >
              <span className="block motion-safe:animate-kc-pop" style={{ animationDelay: `${0.15 + n * 0.12}s` }}>
                <span className="relative block aspect-square rounded-full bg-white shadow-[8px_10px_0_rgba(16,32,26,0.18)] transition-transform duration-500 [transition-timing-function:cubic-bezier(0.34,1.56,0.64,1)] group-hover:scale-[1.06] group-hover:rotate-3">
                  <Image
                    src={p.thumbnail}
                    alt=""
                    fill
                    priority={i === 0 && n === 0}
                    sizes="(max-width: 1024px) 50vw, 300px"
                    className="rounded-full object-contain p-[15%] mix-blend-multiply"
                  />
                  {p.price && (
                    <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-blk-ink px-3.5 py-1 text-[14px] font-bold text-white">
                      {p.price}
                    </span>
                  )}
                </span>
              </span>
            </LocalizedClientLink>
          ))}

          {/* Spinning badge */}
          <div className="absolute left-[34%] bottom-[6%] z-30 h-28 w-28 small:h-36 small:w-36 motion-safe:animate-kc-pop" style={{ animationDelay: "0.5s" }}>
            <svg viewBox="0 0 120 120" className="absolute inset-0 motion-safe:animate-kc-spin-ring" aria-hidden>
              <defs>
                <path id="kc-ring" d="M60,60 m-46,0 a46,46 0 1,1 92,0 a46,46 0 1,1 -92,0" />
              </defs>
              <circle cx="60" cy="60" r="58" fill={t.accent} />
              <text fontSize="11.5" fontWeight="800" letterSpacing="2.2" fill={t.accent === "#10201A" || t.accent === "#009245" ? "#FFFFFF" : "#10201A"}>
                <textPath href="#kc-ring">100% ORIGINAL • CASH ON DELIVERY • </textPath>
              </text>
            </svg>
            <span className="absolute inset-0 flex items-center justify-center text-[26px] small:text-[32px] font-extrabold" style={{ color: t.accent === "#10201A" || t.accent === "#009245" ? "#FFFFFF" : "#10201A" }} aria-hidden>
              ৳
            </span>
            <span className="sr-only">100% original products, cash on delivery</span>
          </div>
        </div>
      </div>

      {/* Slide tabs with progress */}
      {slides.length > 1 && (
        <div className="content-container pb-8">
          <div role="tablist" aria-label="Choose a slide" className="grid gap-3" style={{ gridTemplateColumns: `repeat(${slides.length}, minmax(0, 1fr))` }}>
            {slides.map((s, n) => (
              <button
                key={s.key}
                role="tab"
                aria-selected={n === i}
                onClick={() => setI(n)}
                className="group text-left"
              >
                <span className="block h-1.5 overflow-hidden rounded-full" style={{ background: dark ? "rgba(255,255,255,0.25)" : "rgba(16,32,26,0.2)" }}>
                  <span
                    key={`${i}-${n}`}
                    className={`block h-full origin-left ${n === i && !reduced ? "motion-safe:animate-kc-progress" : ""}`}
                    style={{
                      background: t.fg,
                      transform: n < i || (n === i && reduced) ? "scaleX(1)" : n === i ? undefined : "scaleX(0)",
                      animationDuration: `${DURATION}ms`,
                      animationTimingFunction: "linear",
                      animationPlayState: paused ? "paused" : "running",
                    }}
                  />
                </span>
                <span className={`mt-2 block truncate text-[13px] small:text-[14px] font-bold transition-opacity ${n === i ? "opacity-100" : "opacity-60 group-hover:opacity-100"}`}>
                  {s.label}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}
