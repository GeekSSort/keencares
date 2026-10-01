"use client"

import { CategoryTheme } from "@lib/util/category-theme"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import QuickAdd from "@modules/products/components/quick-add"
import Image from "next/image"
import { useCallback, useEffect, useRef, useState } from "react"

export type Slide = {
  key: string
  label: string
  kicker: string
  lines: string[]
  sub: string
  cta: { label: string; href: string }
  theme: CategoryTheme
  products: { handle: string; title: string; thumbnail: string; price?: string }[]
}
export type DealTileData = {
  handle: string
  title: string
  brand: string | null
  thumbnail: string
  price: string
  original: string
  percent: number
  save: string
  variantId: string | null
}
export type BundleTileData = { title: string; percent: number; total: string; original: string; images: string[]; count: number }

const DURATION = 6500

// Three product stickers on the stage: position, tilt and parallax depth (px at the edge of the stage)
const STICKERS = [
  { cls: "left-[2%] top-[6%] w-[56%] rotate-[-6deg] z-10", depth: 26 },
  { cls: "right-[0%] top-[0%] w-[40%] rotate-[8deg]", depth: 14 },
  { cls: "right-[8%] bottom-[4%] w-[46%] rotate-[-3deg] z-20", depth: 36 },
]

const onDark = (hex: string) => hex === "#FFFFFF"
const inkOn = (hex: string) => (hex === "#10201A" || hex === "#009245" || hex === "#5B1A4F" ? "#FFFFFF" : "#10201A")

/* ------------------------------------------------------------------ */

export default function HeroStage({ slides, deal, bundle }: { slides: Slide[]; deal: DealTileData | null; bundle: BundleTileData | null }) {
  const [i, setI] = useState(0)
  const [paused, setPaused] = useState(false)
  const [reduced, setReduced] = useState(false)
  const stage = useRef<HTMLDivElement>(null)
  const swipe = useRef<{ x: number; y: number } | null>(null)
  const slide = slides[i]
  const t = slide.theme
  const dark = onDark(t.fg)

  useEffect(() => setReduced(window.matchMedia("(prefers-reduced-motion: reduce)").matches), [])

  const go = useCallback((dir: 1 | -1) => setI((n) => (n + dir + slides.length) % slides.length), [slides.length])

  useEffect(() => {
    if (paused || reduced || slides.length < 2) return
    const id = setTimeout(() => go(1), DURATION)
    return () => clearTimeout(id)
  }, [i, paused, reduced, go, slides.length])

  // Mouse parallax: write -1..1 into CSS variables (no React re-render per mouse move)
  const onMove = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse" || reduced || !stage.current) return
    const r = stage.current.getBoundingClientRect()
    stage.current.style.setProperty("--mx", (((e.clientX - r.left) / r.width) * 2 - 1).toFixed(3))
    stage.current.style.setProperty("--my", (((e.clientY - r.top) / r.height) * 2 - 1).toFixed(3))
  }
  const onLeave = () => {
    stage.current?.style.setProperty("--mx", "0")
    stage.current?.style.setProperty("--my", "0")
    setPaused(false)
  }
  const par = (depth: number) => ({
    translate: `calc(var(--mx, 0) * ${depth}px) calc(var(--my, 0) * ${depth * 0.7}px)`,
    transition: "translate 0.5s cubic-bezier(0.2, 0.8, 0.2, 1)",
  })

  return (
    <section aria-label="Featured" className="bg-white pb-6 pt-3 small:pb-10 small:pt-5">
      <div className="content-container grid gap-3 small:grid-cols-12 small:gap-4">
        {/* ---------------- Main stage ---------------- */}
        <div
          ref={stage}
          aria-roledescription="carousel"
          onPointerMove={onMove}
          onPointerEnter={() => setPaused(true)}
          onPointerLeave={onLeave}
          onFocusCapture={() => setPaused(true)}
          onBlurCapture={() => setPaused(false)}
          onTouchStart={(e) => (swipe.current = { x: e.touches[0].clientX, y: e.touches[0].clientY })}
          onTouchEnd={(e) => {
            const s = swipe.current
            swipe.current = null
            if (!s) return
            const dx = e.changedTouches[0].clientX - s.x
            const dy = e.changedTouches[0].clientY - s.y
            if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4) go(dx < 0 ? 1 : -1)
          }}
          className="relative isolate flex min-h-[600px] flex-col overflow-hidden rounded-[32px] border-2 border-blk-ink transition-colors duration-700 ease-out small:col-span-8 small:min-h-[600px] small:rounded-[40px]"
          style={{ background: t.bg, color: t.fg }}
        >
          {/* accent blob behind the products, drifting with the mouse */}
          <span aria-hidden className="pointer-events-none absolute -bottom-24 -right-24 -z-10 h-[360px] w-[360px] rounded-full opacity-90 transition-colors duration-700 small:-top-24 small:bottom-auto small:h-[460px] small:w-[460px]" style={{ background: t.accent, ...par(-18) }} />
          <div className="grid flex-1 grid-cols-1 items-center gap-2 px-5 pt-6 xsmall:px-8 small:grid-cols-[1.3fr_1fr] small:gap-4 small:px-10 small:pt-10">
            {/* words */}
            <div key={slide.key} className="relative z-10" aria-live="polite">
              <p
                className="inline-flex items-center gap-2 rounded-full border-2 px-3.5 py-1 text-[12px] font-black uppercase tracking-[0.14em] motion-safe:animate-kc-fade-up"
                style={{ borderColor: t.fg }}
              >
                <span className="h-2 w-2 rounded-full motion-safe:animate-pulse" style={{ background: t.accent === t.bg ? t.fg : t.accent }} />
                {slide.kicker}
              </p>
              <h1
                className={`kc-shout mt-4 ${/[ঀ-৿]/.test(slide.lines[0]) ? "kc-bn" : ""} text-[58px] xsmall:text-[80px] small:text-[72px] medium:text-[82px] large:text-[88px]`}
              >
                {slide.lines.map((line, n) => (
                  <span key={n} className="-mt-[0.14em] block overflow-hidden pb-[0.08em] pt-[0.14em]">
                    <span className="block motion-safe:animate-kc-line-up" style={{ animationDelay: `${0.06 + n * 0.1}s` }}>
                      {line}
                    </span>
                  </span>
                ))}
              </h1>
              {slide.sub && (
                <p className="mt-4 line-clamp-2 max-w-[28rem] xsmall:line-clamp-3 text-[16px] font-medium leading-relaxed opacity-85 motion-safe:animate-kc-fade-up small:text-[17px]" style={{ animationDelay: "0.25s" }}>
                  {slide.sub}
                </p>
              )}
              <div className="mt-6 flex flex-wrap gap-2.5 motion-safe:animate-kc-fade-up" style={{ animationDelay: "0.35s" }}>
                <LocalizedClientLink
                  href={slide.cta.href}
                  className="group/cta inline-flex h-[52px] items-center gap-2 rounded-full border-2 border-blk-ink bg-blk-ink pl-6 pr-1.5 text-[15px] xsmall:h-14 xsmall:pl-7 xsmall:pr-2 xsmall:text-[16px] font-bold text-white shadow-[4px_4px_0_rgba(0,0,0,0.25)] transition-transform hover:-translate-y-0.5 active:translate-y-0.5"
                >
                  {slide.cta.label}
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-blk-lime text-blk-ink transition-transform duration-300 group-hover/cta:rotate-[-35deg]" aria-hidden>→</span>
                </LocalizedClientLink>
                <LocalizedClientLink
                  href="/store"
                  className={`inline-flex h-[52px] items-center rounded-full border-2 px-5 text-[15px] font-bold transition-colors xsmall:h-14 xsmall:px-6 xsmall:text-[16px] ${dark ? "border-white hover:bg-white hover:text-blk-ink" : "border-blk-ink hover:bg-blk-ink hover:text-white"}`}
                >
                  Browse all
                </LocalizedClientLink>
              </div>
            </div>

            {/* product stickers */}
            <div className="relative mx-auto h-[300px] w-full max-w-[380px] xsmall:h-[340px] small:h-[440px] small:max-w-none">
              {slide.products.map((p, n) => (
                <LocalizedClientLink
                  key={`${slide.key}-${p.handle}`}
                  href={`/products/${p.handle}`}
                  aria-label={`${p.title}${p.price ? `, ${p.price}` : ""}`}
                  className={`group absolute ${STICKERS[n].cls}`}
                  style={par(STICKERS[n].depth)}
                >
                  <span className="block motion-safe:animate-kc-pop" style={{ animationDelay: `${0.12 + n * 0.12}s` }}>
                    <span className="relative block aspect-square rounded-full border-2 border-blk-ink bg-white shadow-[8px_10px_0_rgba(16,32,26,0.22)] transition-transform duration-500 [transition-timing-function:cubic-bezier(0.34,1.56,0.64,1)] group-hover:rotate-3 group-hover:scale-[1.06]">
                      <Image
                        src={p.thumbnail}
                        alt=""
                        fill
                        priority={i === 0 && n === 0}
                        sizes="(max-width: 1024px) 50vw, 280px"
                        className="rounded-full object-contain p-[16%] mix-blend-multiply"
                      />
                      {p.price && (
                        <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border-2 border-blk-ink bg-blk-lime px-3 py-0.5 text-[14px] font-black text-blk-ink">
                          {p.price}
                        </span>
                      )}
                    </span>
                  </span>
                </LocalizedClientLink>
              ))}

              {/* spinning seal */}
              <div className="absolute bottom-[8%] left-[30%] z-30 h-24 w-24 motion-safe:animate-kc-pop small:h-32 small:w-32" style={{ animationDelay: "0.5s", ...par(44) }}>
                <svg viewBox="0 0 120 120" className="absolute inset-0 motion-safe:animate-kc-spin-ring" aria-hidden>
                  <defs>
                    <path id="kc-ring" d="M60,60 m-46,0 a46,46 0 1,1 92,0 a46,46 0 1,1 -92,0" />
                  </defs>
                  <circle cx="60" cy="60" r="58" fill="#10201A" />
                  <text fontSize="11.5" fontWeight="800" letterSpacing="2.2" fill="#D4F53C">
                    <textPath href="#kc-ring">100% ORIGINAL • CASH ON DELIVERY • </textPath>
                  </text>
                </svg>
                <span className="absolute inset-0 flex items-center justify-center text-[24px] font-extrabold text-white small:text-[30px]" aria-hidden>৳</span>
                <span className="sr-only">100% original products, cash on delivery</span>
              </div>
            </div>
          </div>

          {/* slide tabs with progress */}
          {slides.length > 1 && (
            <div className="relative z-10 flex items-end gap-3 px-5 pb-5 pt-4 xsmall:px-8 small:px-10 small:pb-7">
              <div role="tablist" aria-label="Choose a slide" className="grid flex-1 gap-2 small:gap-3" style={{ gridTemplateColumns: `repeat(${slides.length}, minmax(0, 1fr))` }}>
                {slides.map((s, n) => (
                  <button key={s.key} role="tab" aria-selected={n === i} aria-label={s.label} onClick={() => setI(n)} className="group py-2 text-left">
                    <span className="block h-1.5 overflow-hidden rounded-full" style={{ background: dark ? "rgba(255,255,255,0.28)" : "rgba(16,32,26,0.22)" }}>
                      <span
                        key={`${i}-${n}`}
                        className={`block h-full origin-left ${n === i && !reduced ? "motion-safe:animate-kc-progress" : ""}`}
                        style={{
                          background: t.fg,
                          transform: n < i || (n === i && reduced) ? "scaleX(1)" : n === i ? undefined : "scaleX(0)",
                          animationDuration: `${DURATION}ms`,
                          animationPlayState: paused ? "paused" : "running",
                        }}
                      />
                    </span>
                    <span className={`mt-2 hidden truncate text-[13px] font-bold transition-opacity xsmall:block ${n === i ? "opacity-100" : "opacity-60 group-hover:opacity-100"}`}>{s.label}</span>
                  </button>
                ))}
              </div>
              <div className="hidden shrink-0 gap-2 small:flex">
                {([-1, 1] as const).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => go(d)}
                    aria-label={d === 1 ? "Next slide" : "Previous slide"}
                    className={`flex h-11 w-11 items-center justify-center rounded-full border-2 transition-colors ${dark ? "border-white hover:bg-white hover:text-blk-ink" : "border-blk-ink hover:bg-blk-ink hover:text-white"}`}
                  >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden className={d === -1 ? "rotate-180" : ""}>
                      <path d="M5 12h14M13 6l6 6-6 6" />
                    </svg>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* ---------------- Side tiles ---------------- */}
        <div className="grid gap-3 xsmall:grid-cols-2 small:col-span-4 small:grid-cols-1 small:grid-rows-2 small:gap-4">
          {deal ? <DealTile deal={deal} /> : <CodTile />}
          {bundle ? <BundleTile bundle={bundle} /> : <TrackTile />}
        </div>
      </div>

      <TrustStrip />
    </section>
  )
}

/* ------------------------------------------------------------------ */

const tile =
  "group relative flex min-h-[260px] flex-col overflow-hidden rounded-[32px] border-2 border-blk-ink p-5 transition-all duration-300 hover:-translate-y-1 hover:shadow-[6px_6px_0_#10201A] small:min-h-0 small:p-6"

function DealTile({ deal }: { deal: DealTileData }) {
  return (
    <div className={`${tile} bg-blk-sun motion-safe:animate-kc-fade-up`} data-product-card style={{ animationDelay: "0.1s" }}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[12px] font-black uppercase tracking-[0.12em]">
          <span aria-hidden className="inline-block motion-safe:animate-kc-wiggle">⚡</span> Today&apos;s top deal
        </p>
        <span className="rounded-full bg-blk-ink px-3 py-1 text-[12px] font-black text-blk-lime">Save {deal.save}</span>
      </div>

      <LocalizedClientLink href={`/products/${deal.handle}`} className="mt-3 flex flex-1 items-center gap-4">
        <span className="relative aspect-square w-[44%] max-w-[180px] shrink-0 rounded-full border-2 border-blk-ink bg-white">
          <Image src={deal.thumbnail} alt={deal.title} fill sizes="180px" className="rounded-full object-contain p-[15%] mix-blend-multiply transition-transform duration-500 group-hover:-rotate-6 group-hover:scale-110" />
          <span className="absolute -right-2 -top-1 flex h-14 w-14 rotate-12 items-center justify-center rounded-full border-2 border-blk-ink bg-blk-rose text-[16px] font-black leading-none">
            −{deal.percent}%
          </span>
        </span>
        <span className="min-w-0">
          {deal.brand && <span className="block truncate text-[12px] font-black uppercase tracking-wide opacity-70">{deal.brand}</span>}
          <span className="line-clamp-2 text-[16px] font-bold leading-snug">{deal.title}</span>
          <span className="mt-2 flex flex-wrap items-baseline gap-x-2">
            <span className="kc-shout text-[38px] leading-none">{deal.price}</span>
            <span className="text-[14px] font-semibold line-through opacity-60">{deal.original}</span>
          </span>
        </span>
      </LocalizedClientLink>

      <div className="mt-3 flex items-center justify-between gap-2">
        <LocalizedClientLink href="/store?sortBy=price_asc" className="text-[13px] font-bold underline-offset-4 opacity-75 hover:underline hover:opacity-100">More offers →</LocalizedClientLink>
        {deal.variantId ? (
          <QuickAdd variantId={deal.variantId} title={deal.title} />
        ) : (
          <LocalizedClientLink href={`/products/${deal.handle}`} className="inline-flex h-11 items-center rounded-full bg-blk-ink px-5 text-[14px] font-bold text-white">
            View deal →
          </LocalizedClientLink>
        )}
      </div>
    </div>
  )
}

function BundleTile({ bundle }: { bundle: BundleTileData }) {
  return (
    <LocalizedClientLink href="/bundles" className={`${tile} bg-blk-ink text-white motion-safe:animate-kc-fade-up`} style={{ animationDelay: "0.2s" }}>
      <span aria-hidden className="absolute -bottom-16 -right-16 h-48 w-48 rounded-full bg-blk-green/60 transition-transform duration-700 group-hover:scale-125" />
      <p className="relative text-[12px] font-black uppercase tracking-[0.14em] text-blk-lime">Bundle &amp; save</p>
      <p className="kc-shout relative mt-1 text-[56px] leading-[0.9] text-blk-lime small:text-[64px]">
        Save {bundle.percent}%
      </p>
      <p className="relative mt-1 line-clamp-1 text-[15px] font-semibold text-white/80">{bundle.title}</p>

      <div className="relative my-4 flex flex-1 items-center -space-x-5">
        {bundle.images.map((src, n) => (
          <span
            key={src}
            className="relative aspect-square w-[30%] max-w-[110px] rounded-full border-2 border-blk-ink bg-white shadow-[4px_4px_0_rgba(0,0,0,0.35)] transition-transform duration-500 [transition-timing-function:cubic-bezier(0.34,1.56,0.64,1)] group-hover:-translate-y-2"
            style={{ transitionDelay: `${n * 70}ms`, zIndex: 3 - n, rotate: `${(n - 1) * 6}deg` }}
          >
            <Image src={src} alt="" fill sizes="110px" className="rounded-full object-contain p-[18%] mix-blend-multiply" />
          </span>
        ))}
        {bundle.images.length > 1 && (
          <span className="relative z-10 ml-3 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blk-lime text-[22px] font-black text-blk-ink" aria-hidden>+</span>
        )}
      </div>

      <div className="relative flex items-end justify-between gap-3">
        <p className="text-[14px]">
          <b className="text-[22px]">{bundle.total}</b> <span className="text-white/55 line-through">{bundle.original}</span>
        </p>
        <span className="flex h-12 shrink-0 items-center gap-2 rounded-full bg-blk-lime px-4 text-[14px] font-black text-blk-ink transition-transform duration-300 group-hover:translate-x-1">
          {bundle.count > 1 ? `${bundle.count} bundles` : "See bundle"} <span aria-hidden>→</span>
        </span>
      </div>
    </LocalizedClientLink>
  )
}

function CodTile() {
  return (
    <LocalizedClientLink href="/delivery" className={`${tile} bg-blk-sun`}>
      <p className="text-[12px] font-black uppercase tracking-[0.14em]">All 64 districts</p>
      <p className="kc-shout mt-1 text-[56px] leading-[0.9]">Cash on delivery</p>
      <p className="mt-auto pt-4 text-[15px] font-semibold">Check it in front of the rider, then pay. →</p>
    </LocalizedClientLink>
  )
}

function TrackTile() {
  return (
    <LocalizedClientLink href="/track" className={`${tile} bg-blk-ink text-white`}>
      <p className="text-[12px] font-black uppercase tracking-[0.14em] text-blk-lime">Ordered already?</p>
      <p className="kc-shout mt-1 text-[56px] leading-[0.9] text-blk-lime">Track your order</p>
      <p className="mt-auto pt-4 text-[15px] font-semibold text-white/80">Phone number + order number. →</p>
    </LocalizedClientLink>
  )
}

const TRUST = [
  { d: "M9 12l2 2 4-4m5.6-3.4A12 12 0 0 1 12 2.9a12 12 0 0 1-8.6 3.1A12 12 0 0 0 12 21a12 12 0 0 0 8.6-14.4z", t: "100% original", s: "Authorised importers only", bg: "bg-blk-lime" },
  { d: "M8 7V3m8 4V3M3 11h18M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z", t: "Fresh expiry", s: "Batch & date on every page", bg: "bg-blk-sky" },
  { d: "M3 7h11v9H3zM14 10h4l3 3v3h-7M7.5 19a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zm10 0a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z", t: "Cash on delivery", s: "All 64 districts", bg: "bg-blk-sun" },
  { d: "M3 12a9 9 0 1 0 3-6.7L3 8m0-5v5h5", t: "Easy returns", s: "Damaged? Replaced free", bg: "bg-blk-rose" },
]

function TrustStrip() {
  return (
    <div className="content-container mt-3 small:mt-4">
      <ul className="grid grid-cols-2 gap-2 rounded-[28px] border-2 border-blk-ink bg-blk-paper p-2 medium:grid-cols-4">
        {TRUST.map((x, n) => (
          <li key={x.t} className="flex items-center gap-2.5 rounded-[20px] bg-white px-2.5 py-3 motion-safe:animate-kc-fade-up small:gap-3 small:px-4" style={{ animationDelay: `${0.3 + n * 0.07}s` }}>
            <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-blk-ink small:h-10 small:w-10 ${x.bg}`}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d={x.d} />
              </svg>
            </span>
            <span className="min-w-0">
              <span className="block text-[14px] font-black leading-tight small:truncate small:text-[15px]">{x.t}</span>
              <span className="mt-0.5 block text-[12px] leading-snug text-blk-ink/65 small:truncate small:text-[13px]">{x.s}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
