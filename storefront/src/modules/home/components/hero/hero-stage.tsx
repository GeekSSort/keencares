"use client"

import { CategoryTheme } from "@lib/util/category-theme"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Icon, IconName } from "@modules/common/icons/kc-icons"
import { SITE, daysLabel } from "@lib/site"
import QuickAdd from "@modules/products/components/quick-add"
import Image from "next/image"
import { useCallback, useEffect, useRef, useState } from "react"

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

export type HeroProduct = { handle: string; title: string; thumbnail: string; price?: string }
/** A best seller with everything a hero slide needs: price, saving, the colour of its category, and a variant to add. */
export type FeaturedProduct = DealTileData & { theme: { bg: string; fg: string; accent: string }; category: string | null }

export type CatSlide = {
  handle: string
  name: string
  description?: string | null
  theme: { bg: string; fg: string; accent: string }
  products: HeroProduct[]
}

const DURATION = 6500
// product stickers on a category slide: position, tilt and parallax depth
const STICKERS = [
  { cls: "left-[2%] top-[6%] w-[56%] rotate-[-6deg] z-10", depth: 26 },
  { cls: "right-[0%] top-[0%] w-[40%] rotate-[8deg]", depth: 14 },
  { cls: "right-[8%] bottom-[4%] w-[46%] rotate-[-3deg] z-20", depth: 36 },
]
const GREEN = { bg: "#00873F", fg: "#FFFFFF", accent: "#BDEB3B" }

type Slide = {
  key: string
  label: string
  theme: { bg: string; fg: string; accent: string }
  lines: string[]
  sub: string
  actions: React.ReactNode
  visual: React.ReactNode
  /** replaces the headline / sub / actions block (product slides bring their own: name, price, add to bag) */
  content?: React.ReactNode
}

const circle = "relative block rounded-full border-2 border-blk-ink bg-white shadow-[8px_10px_0_rgba(16,32,26,0.22)]"

/* ------------------------------------------------------------------ */

export default function HeroStage({ featured, cats, deal, bundle }: { featured: FeaturedProduct[]; cats: CatSlide[]; deal: DealTileData | null; bundle: BundleTileData | null }) {
  const [i, setI] = useState(0)
  const [paused, setPaused] = useState(false)
  const [reduced, setReduced] = useState(false)
  const stage = useRef<HTMLDivElement>(null)
  const swipe = useRef<{ x: number; y: number } | null>(null)

  useEffect(() => setReduced(window.matchMedia("(prefers-reduced-motion: reduce)").matches), [])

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

  const solid = "group/cta inline-flex h-14 items-center gap-2 rounded-full border-2 border-blk-ink bg-blk-ink pl-7 pr-2 text-[16px] font-bold text-white shadow-[4px_4px_0_rgba(0,0,0,0.25)] transition-transform hover:-translate-y-0.5 active:translate-y-0.5"
  const arrow = "flex h-10 w-10 items-center justify-center rounded-full bg-blk-lime text-blk-ink transition-transform duration-300 group-hover/cta:rotate-[-35deg]"
  const outline = (light: boolean) =>
    `inline-flex h-14 items-center rounded-full border-2 px-6 text-[16px] font-bold transition-colors ${light ? "border-white hover:bg-white hover:text-blk-ink" : "border-blk-ink hover:bg-blk-ink hover:text-white"}`

  // product photos as round stickers with their price: the picture of every slide
  const stickers = (products: HeroProduct[]) => (
    <div className="relative mx-auto h-[300px] w-full max-w-[380px] small:h-[440px] small:max-w-none">
      {products.map((p, n) => (
        <LocalizedClientLink key={p.handle} href={`/products/${p.handle}`} aria-label={`${p.title}${p.price ? `, ${p.price}` : ""}`} className={`group absolute ${STICKERS[n].cls}`} style={par(STICKERS[n].depth)}>
          <span className="block motion-safe:animate-kc-pop" style={{ animationDelay: `${0.12 + n * 0.12}s` }}>
            <span className={`${circle} aspect-square transition-transform duration-500 [transition-timing-function:cubic-bezier(0.16,1,0.3,1)] group-hover:rotate-3 group-hover:scale-[1.06]`}>
              <Image src={p.thumbnail} alt="" fill sizes="280px" className="rounded-full object-contain p-[16%] mix-blend-multiply" />
              {p.price && <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border-2 border-blk-ink bg-blk-lime px-3 py-0.5 text-[14px] font-black text-blk-ink">{p.price}</span>}
            </span>
          </span>
        </LocalizedClientLink>
      ))}
    </div>
  )

  const slides: Slide[] = []

  for (const p of featured) {
    const onDark = p.theme.fg === "#FFFFFF"
    const chip = "rounded-full border-2 border-blk-ink px-3 py-1 text-[13px] font-black uppercase tracking-wide text-blk-ink"
    slides.push({
      key: p.handle,
      label: p.title,
      theme: p.theme,
      lines: [],
      sub: "",
      actions: null,
      content: (
        <div data-product-card>
          <div className="flex flex-wrap items-center gap-2 motion-safe:animate-kc-fade-up">
            <span className={`${chip} bg-white`}>Best seller</span>
            {p.percent > 0 && <span className={`${chip} bg-blk-lime`}>−{p.percent}%</span>}
            {(p.brand || p.category) && <span className="text-[14px] font-bold">{p.brand || p.category}</span>}
          </div>
          <h2 className="kc-shout mt-4 line-clamp-3 text-[40px] leading-[0.95] medium:text-[52px] large:text-[60px] motion-safe:animate-kc-fade-up" style={{ animationDelay: "0.08s" }}>{p.title}</h2>
          <p className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 motion-safe:animate-kc-fade-up" style={{ animationDelay: "0.16s" }}>
            <span className="kc-shout text-[56px] leading-none medium:text-[68px]">{p.price}</span>
            {p.percent > 0 && (
              <>
                <span className="text-[18px] font-semibold line-through">{p.original}</span>
                <span className="rounded-full bg-blk-ink px-3 py-1 text-[13px] font-bold text-white">Save {p.save}</span>
              </>
            )}
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-2.5 motion-safe:animate-kc-fade-up" style={{ animationDelay: "0.24s" }}>
            {p.variantId ? (
              <QuickAdd variantId={p.variantId} title={p.title} big />
            ) : (
              <LocalizedClientLink href={`/products/${p.handle}`} className={solid}>
                Choose options <span className={arrow} aria-hidden>→</span>
              </LocalizedClientLink>
            )}
            <LocalizedClientLink href={`/products/${p.handle}`} className={outline(onDark)}>View details</LocalizedClientLink>
          </div>
          <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-1 text-[14px] font-semibold motion-safe:animate-kc-fade-up" style={{ animationDelay: "0.32s" }}>
            {["100% original", "Cash on delivery", `${daysLabel(SITE.delivery.insideDays)} in Dhaka`].map((x) => (
              <li key={x} className="flex items-center gap-1.5"><Icon name="check" size={15} /> {x}</li>
            ))}
          </ul>
          {/* the photo the add-to-bag animation flies from */}
          <Image src={p.thumbnail} alt="" width={1} height={1} className="pointer-events-none absolute h-px w-px opacity-0" />
        </div>
      ),
      visual: (
        <LocalizedClientLink href={`/products/${p.handle}`} aria-label={`${p.title}, ${p.price}`} className="group relative mx-auto block w-[min(100%,460px)]" style={par(22)}>
          <span className={`${circle} aspect-square motion-safe:animate-kc-pop transition-transform duration-500 [transition-timing-function:cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.04]`}>
            <Image src={p.thumbnail} alt="" fill sizes="460px" priority className="rounded-full object-contain p-[14%] mix-blend-multiply" />
          </span>
          {p.percent > 0 && (
            <span className="absolute right-[4%] top-[4%] flex h-20 w-20 rotate-[10deg] items-center justify-center rounded-full border-2 border-blk-ink bg-blk-lime text-[22px] font-black text-blk-ink motion-safe:animate-kc-pop" style={{ animationDelay: "0.25s" }}>−{p.percent}%</span>
          )}
        </LocalizedClientLink>
      ),
    })
  }

  // no products to feature (an empty catalogue): fall back to the brand line and the category slides
  if (!featured.length) {
    slides.push({
        key: "brand",
        label: "KeenCares",
        theme: GREEN,
        lines: ["সঠিক পণ্য,", "সঠিক যত্ন"],
        sub: "Original supplements, health care and beauty from the USA, UK and Korea.",
        actions: (
          <>
            <LocalizedClientLink href="#best-sellers" className={solid}>
              Shop best sellers <span className={arrow} aria-hidden>→</span>
            </LocalizedClientLink>
            <LocalizedClientLink href="/store" className={outline(true)}>Browse all</LocalizedClientLink>
          </>
        ),
        visual: null,
      })

    for (const c of cats) {
      const parts = c.name.split(" & ")
      const dark = c.theme.fg === "#FFFFFF"
      slides.push({
        key: c.handle,
        label: c.name,
        theme: c.theme,
        lines: parts.length > 1 ? [parts[0] + " &", parts[1]] : [c.name],
        sub: c.description || "",
        actions: (
          <>
            <LocalizedClientLink href={`/categories/${c.handle}`} className={solid}>
              Shop {c.name} <span className={arrow} aria-hidden>→</span>
            </LocalizedClientLink>
            <LocalizedClientLink href="/store" className={outline(dark)}>Browse all</LocalizedClientLink>
          </>
        ),
        visual: stickers(c.products),
      })
    }
  }

  const total = slides.length
  const go = useCallback((d: 1 | -1) => setI((n) => (n + d + total) % total), [total])
  useEffect(() => {
    if (paused || reduced || total < 2) return
    const id = setTimeout(() => go(1), DURATION)
    return () => clearTimeout(id)
  }, [i, paused, reduced, go, total])

  if (!total) return null
  const slide = slides[Math.min(i, total - 1)]
  const t = slide.theme
  const light = t.fg === "#FFFFFF"

  return (
    <section aria-label="Featured" className="bg-white pb-6 pt-3 small:flex small:min-h-[calc(100dvh-var(--kc-head))] small:flex-col small:pb-[clamp(12px,2vh,40px)]">
      {/* product slides use the product name as their heading, so the page title lives here */}
      {featured.length > 0 && <h1 className="sr-only">KeenCares: original supplements, health care and beauty in Bangladesh</h1>}
      <div className="content-container grid w-full gap-3 small:flex-1 small:grid-cols-12 small:gap-4">
        <div
          ref={stage}
          aria-roledescription="carousel"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "ArrowRight") go(1)
            if (e.key === "ArrowLeft") go(-1)
          }}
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
          className={`kc-light relative isolate flex min-h-[600px] flex-col overflow-hidden rounded-[32px] border-2 border-blk-ink outline-none transition-colors duration-700 ease-out focus-visible:ring-4 focus-visible:ring-blk-lime small:col-span-8 small:min-h-0 small:rounded-[40px]`}
          style={{ background: t.bg, color: t.fg }}
        >
          <span aria-hidden className="pointer-events-none absolute -right-24 -top-24 -z-10 h-[520px] w-[520px] rounded-full transition-colors duration-700" style={{ background: t.accent, ...par(-18) }} />

          <div className="grid flex-1 grid-cols-1 items-center gap-2 px-5 pt-6 xsmall:px-8 small:grid-cols-[1.15fr_1fr] small:gap-6 small:px-10 small:pt-[clamp(16px,3vh,40px)]">
            <div key={slide.key} className="relative z-10" aria-live="polite">
              {slide.content ?? (
                <>
                  <h1 className={`kc-shout ${/[ঀ-৿]/.test(slide.lines[0]) ? "kc-bn" : ""} text-[58px] xsmall:text-[80px] small:text-[68px] medium:text-[78px] large:text-[84px]`}>
                    {slide.lines.map((line, n) => (
                      <span key={n} className="-mt-[0.14em] block overflow-hidden pb-[0.08em] pt-[0.14em]">
                        <span className="block motion-safe:animate-kc-line-up" style={{ animationDelay: `${0.06 + n * 0.1}s` }}>{line}</span>
                      </span>
                    ))}
                  </h1>
                  {slide.sub && <p className="mt-4 line-clamp-2 max-w-[30rem] text-[17px] font-semibold leading-relaxed motion-safe:animate-kc-fade-up" style={{ animationDelay: "0.25s" }}>{slide.sub}</p>}
                  <div className="mt-6 flex flex-wrap gap-2.5 motion-safe:animate-kc-fade-up" style={{ animationDelay: "0.35s" }}>{slide.actions}</div>
                </>
              )}
            </div>
            <div key={`${slide.key}-v`}>{slide.visual}</div>
          </div>

          {total > 1 && (
            <div className="relative z-10 flex items-end gap-3 px-5 pb-5 pt-4 xsmall:px-8 small:px-10">
              <div role="tablist" aria-label="Choose a slide" className="grid flex-1 gap-2 small:gap-3" style={{ gridTemplateColumns: `repeat(${total}, minmax(0, 1fr))` }}>
                {slides.map((s, n) => (
                  <button key={s.key} role="tab" aria-selected={n === i} aria-label={s.label} onClick={() => setI(n)} className="group py-2 text-left">
                    <span className="block h-1.5 overflow-hidden rounded-full" style={{ background: light ? "rgba(255,255,255,0.28)" : "rgba(16,32,26,0.22)" }}>
                      <span
                        key={`${i}-${n}`}
                        className={`block h-full origin-left ${n === i && !reduced ? "motion-safe:animate-kc-progress" : ""}`}
                        style={{ background: t.fg, transform: n < i || (n === i && reduced) ? "scaleX(1)" : n === i ? undefined : "scaleX(0)", animationDuration: `${DURATION}ms`, animationPlayState: paused ? "paused" : "running" }}
                      />
                    </span>
                    <span className={`mt-2 hidden truncate text-[13px] xsmall:block ${n === i ? "font-black" : "font-semibold group-hover:underline"}`}>{s.label}</span>
                  </button>
                ))}
              </div>
              <div className="hidden shrink-0 gap-2 small:flex">
                {([-1, 1] as const).map((d) => (
                  <button key={d} type="button" onClick={() => go(d)} aria-label={d === 1 ? "Next slide" : "Previous slide"} className={`flex h-11 w-11 items-center justify-center rounded-full border-2 transition-colors ${light ? "border-white hover:bg-white hover:text-blk-ink" : "border-blk-ink hover:bg-blk-ink hover:text-white"}`}>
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
          {deal && <DealTile deal={deal} />}
          {bundle && <BundleTile bundle={bundle} />}
          {/* always two blocks on the right: a missing deal / bundle is replaced by the support tile */}
          {(!deal || !bundle) && <SupportTile className={deal || bundle ? "" : "small:row-span-2"} />}
        </div>
      </div>

      <TrustStrip />
    </section>
  )
}

/* ------------------------------------------------------------------ */

const tile =
  "group relative flex min-h-[260px] flex-col overflow-hidden rounded-[32px] border-2 border-blk-ink p-5 transition-all duration-300 hover:-translate-y-1 hover:shadow-[6px_6px_0_rgb(var(--kc-shadow))] small:min-h-0 small:p-6"

function DealTile({ deal, className = "" }: { deal: DealTileData; className?: string }) {
  return (
    <section aria-label="Today's top deal" className={`${tile} ${className} bg-blk-lime`} data-product-card>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[20px] font-black leading-tight">Top deal today</h2>
        <span className="rounded-full bg-blk-ink px-3 py-1 text-[13px] font-black text-blk-lime tabular-nums">Save {deal.save}</span>
      </div>

      <LocalizedClientLink href={`/products/${deal.handle}`} className="mt-3 flex flex-1 items-center gap-4">
        <span className="relative aspect-square w-[44%] max-w-[180px] shrink-0 rounded-full border-2 border-blk-ink bg-white">
          <Image src={deal.thumbnail} alt={deal.title} fill sizes="180px" className="rounded-full object-contain p-[15%] mix-blend-multiply transition-transform duration-500 group-hover:-rotate-6 group-hover:scale-110" />
          <span className="absolute -right-2 -top-1 flex h-14 w-14 rotate-12 items-center justify-center rounded-full border-2 border-blk-ink bg-blk-green text-white text-[16px] font-black leading-none">
            −{deal.percent}%
          </span>
        </span>
        <span className="min-w-0">
          {deal.brand && <span className="block truncate text-[13px] font-bold opacity-70">{deal.brand}</span>}
          <span className="line-clamp-2 text-[16px] font-bold leading-snug">{deal.title}</span>
          <span className="mt-2 flex flex-wrap items-baseline gap-x-2">
            <span className="kc-shout text-[38px] leading-none">{deal.price}</span>
            <span className="text-[14px] font-semibold line-through">{deal.original}</span>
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
    </section>
  )
}

function BundleTile({ bundle, className = "" }: { bundle: BundleTileData; className?: string }) {
  return (
    <LocalizedClientLink href="/bundles" className={`${tile} ${className} kc-light bg-blk-ink text-white`}>
      <span aria-hidden className="absolute -bottom-16 -right-16 h-48 w-48 rounded-full bg-blk-green/60 transition-transform duration-700 group-hover:scale-125" />
      <h2 className="kc-shout relative text-[56px] leading-[0.9] text-blk-lime small:text-[64px]">
        Save {bundle.percent}%
      </h2>
      <p className="relative mt-1 line-clamp-1 text-[15px] font-semibold text-white/80">when you buy the {bundle.title} bundle</p>

      <div className="relative my-4 flex flex-1 items-center -space-x-5">
        {bundle.images.map((src, n) => (
          <span
            key={src}
            className="relative aspect-square w-[30%] max-w-[110px] rounded-full border-2 border-blk-ink bg-white shadow-[4px_4px_0_rgba(0,0,0,0.35)] transition-transform duration-500 [transition-timing-function:cubic-bezier(0.16,1,0.3,1)] group-hover:-translate-y-2"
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

function SupportTile({ className = "" }: { className?: string }) {
  return (
    <section aria-label="Talk to a person" className={`${tile} ${className} kc-light bg-blk-ink text-white`}>
      <span aria-hidden className="absolute -bottom-16 -right-16 h-48 w-48 rounded-full bg-blk-green/60" />
      <h2 className="kc-shout relative text-[44px] leading-[0.9] text-blk-lime small:text-[52px]">Not sure what to pick?</h2>
      <p className="relative mt-3 text-[15px] font-semibold text-white/80">Ask a person. {SITE.hours}.</p>
      <div className="relative mt-auto flex flex-wrap gap-2 pt-5">
        <a href={`tel:${SITE.phone}`} className="inline-flex h-12 items-center gap-2 rounded-full bg-blk-lime px-5 text-[15px] font-black text-blk-ink transition-transform hover:-translate-y-0.5 active:translate-y-0.5">
          <Icon name="phone" size={18} /> {SITE.phoneDisplay}
        </a>
        {SITE.whatsapp && (
          <a href={`https://wa.me/${SITE.whatsapp}`} target="_blank" rel="noreferrer" className="inline-flex h-12 items-center rounded-full border-2 border-white px-5 text-[15px] font-bold transition-colors hover:bg-white hover:text-blk-ink">
            WhatsApp
          </a>
        )}
      </div>
    </section>
  )
}

const TRUST: { icon: IconName; t: string; s: string }[] = [
  { icon: "shield", t: "100% original", s: "authorised importers only" },
  { icon: "calendar", t: "Fresh expiry", s: "batch & date on every page" },
  { icon: "cash", t: "Cash on delivery", s: "all 64 districts" },
  { icon: "return", t: "Easy returns", s: "damaged? replaced free" },
]

function TrustStrip() {
  return (
    <div className="content-container mt-4 small:mt-3">
      <ul className="grid grid-cols-2 gap-x-4 gap-y-3 border-y-2 border-blk-ink py-4 small:py-3 medium:flex medium:items-center medium:justify-between">
        {TRUST.map((x) => (
          <li key={x.t} className="flex items-start gap-2.5 medium:items-center">
            <Icon name={x.icon} size={22} className="mt-0.5 shrink-0 text-blk-leaf medium:mt-0" />
            <p className="text-[14px] leading-snug small:text-[15px]">
              <b className="font-black">{x.t}</b> <span className="text-blk-ink/70">· {x.s}</span>
            </p>
          </li>
        ))}
      </ul>
    </div>
  )
}
