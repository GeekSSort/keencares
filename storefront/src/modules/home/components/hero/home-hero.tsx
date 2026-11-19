"use client"

import { useT } from "@lib/i18n/client"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Image from "next/image"
import { useCallback, useEffect, useRef, useState } from "react"
import { BuyChip, type HeroProduct } from "./hero-stage"

/** The first slide, drawn as the Figma frame "Hero": a pale banner, words on the left, the Figma artwork on the right. */
export type FigmaSlide = { key: string; kicker: string; lines: string[]; sub: string; href: string; cta: string; bg: string; image: string }

/** Every slide after it, drawn as the shop's hero always drew them (colour block, round product stickers, Browse all, slide tabs). */
export type LiveSlide = {
  key: string
  label: string
  theme: { bg: string; fg: string; accent: string }
  lines: string[]
  sub: string
  href: string
  cta: string
  /** a product to sell right in the slide (the shop's own slide) */
  buy?: HeroProduct
  products: HeroProduct[]
}

type Slide = ({ kind: "figma" } & FigmaSlide) | ({ kind: "live" } & LiveSlide)

const DURATION = 6500
// product stickers on a slide: position and tilt (as on the shop's hero)
const STICKERS = ["left-[2%] top-[6%] w-[56%] rotate-[-6deg] z-10", "right-[0%] top-[0%] w-[40%] rotate-[8deg]", "right-[8%] bottom-[4%] w-[46%] rotate-[-3deg] z-20"]
const circle = "relative block rounded-full border-2 border-blk-ink bg-white shadow-[8px_10px_0_rgba(16,32,26,0.22)]"

const Arrow = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
)

export default function HomeHero({ figma, live }: { figma: FigmaSlide | null; live: LiveSlide[] }) {
  const tr = useT()
  const slides: Slide[] = [...(figma ? [{ kind: "figma" as const, ...figma }] : []), ...live.map((s) => ({ kind: "live" as const, ...s }))]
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
  const fg = s.kind === "live" ? s.theme.fg : "#10261a"
  const light = fg === "#FFFFFF"
  const nameOf = (x: Slide) => (x.kind === "live" ? x.label : x.lines.join(" "))

  // the shop's own buttons, as on its hero
  const solid = "group/cta inline-flex h-14 items-center gap-2 rounded-full border-2 border-blk-ink bg-blk-ink pl-7 pr-2 text-[16px] font-bold text-white shadow-[4px_4px_0_rgba(0,0,0,0.25)] transition-transform hover:-translate-y-0.5 active:translate-y-0.5"
  const solidArrow = "flex h-10 w-10 items-center justify-center rounded-full bg-blk-lime text-blk-ink transition-transform duration-300 group-hover/cta:rotate-[-35deg]"
  const outline = `inline-flex h-14 items-center rounded-full border-2 px-6 text-[16px] font-bold transition-colors ${light ? "border-white hover:bg-white hover:text-blk-ink" : "border-blk-ink hover:bg-blk-ink hover:text-white"}`

  return (
    <section aria-label={tr("Featured", "বাছাই করা")} className="kc-light mx-auto w-full max-w-[1440px] px-6 pb-6 pt-4">
      <div
        aria-roledescription="carousel"
        tabIndex={0}
        data-moved={moved}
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
        className={`group/hero relative isolate flex h-[512px] overflow-hidden outline-none transition-colors duration-700 ease-out focus-visible:ring-4 focus-visible:ring-[#0f3a22]/40 ${
          s.kind === "figma" ? "items-center rounded-[36px] px-16" : "flex-col rounded-[40px] border-2 border-blk-ink"
        }`}
        style={{ background: s.kind === "figma" ? s.bg : s.theme.bg, color: fg }}
      >
        {s.kind === "figma" ? (
          <>
            {/* words */}
            <div key={s.key} className="relative z-10 flex max-w-[52%] flex-col items-start gap-6" aria-live="polite">
              {s.kicker && <span className={`inline-flex rounded-full bg-white px-3.5 py-1 text-[14px] font-semibold leading-5 ${anim}`}>{s.kicker}</span>}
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
                    <button key={x.key} type="button" role="tab" aria-selected={n === i} aria-label={nameOf(x)} onClick={() => setI(n)} className="flex h-6 items-center">
                      <span className={`block h-2.5 rounded-[5px] transition-all duration-300 ${n === i ? "w-7 bg-[#0f3a22]" : "w-2.5 bg-white hover:bg-[#0f3a22]/40"}`} />
                    </button>
                  ))}
                </div>
              )}
            </div>
            {/* the Figma artwork, disc included */}
            <div key={`${s.key}-v`} aria-hidden className={`absolute bottom-1 right-16 top-1 w-[min(520px,42%)] ${anim}`}>
              <Image src={s.image} alt="" fill sizes="520px" priority className="object-contain object-bottom" />
            </div>
          </>
        ) : (
          <>
            <span aria-hidden className="pointer-events-none absolute -right-24 -top-24 -z-10 h-[520px] w-[520px] rounded-full transition-colors duration-700" style={{ background: s.theme.accent }} />
            <div className="grid min-h-0 flex-1 grid-cols-[1.15fr_1fr] items-center gap-6 px-10 pt-6">
              <div key={s.key} className="relative z-10" aria-live="polite">
                <p role="heading" aria-level={1} className={`kc-shout ${/[ঀ-৿]/.test(s.lines[0]) ? "kc-bn" : ""} text-[64px] medium:text-[80px]`}>
                  {s.lines.map((line, n) => (
                    <span key={n} className="-mt-[0.14em] block overflow-hidden pb-[0.08em] pt-[0.14em]">
                      <span className="block group-data-[moved=true]/hero:motion-safe:animate-kc-line-up" style={{ animationDelay: `${0.06 + n * 0.1}s` }}>{line}</span>
                    </span>
                  ))}
                </p>
                {s.sub && <p className="mt-4 line-clamp-2 max-w-[30rem] text-[16px] font-semibold leading-relaxed group-data-[moved=true]/hero:motion-safe:animate-kc-fade-up" style={{ animationDelay: "0.25s" }}>{s.sub}</p>}
                {s.buy && <BuyChip product={s.buy} className="mt-5 max-w-[26rem]" />}
                <div className={`${s.buy ? "mt-3" : "mt-6"} flex flex-wrap gap-2.5 group-data-[moved=true]/hero:motion-safe:animate-kc-fade-up`} style={{ animationDelay: "0.35s" }}>
                  <LocalizedClientLink href={s.href} className={solid}>
                    {s.cta} <span className={solidArrow} aria-hidden>→</span>
                  </LocalizedClientLink>
                  <LocalizedClientLink href="/store" className={outline}>{tr("Browse all", "সব পণ্য দেখুন")}</LocalizedClientLink>
                </div>
              </div>
              {/* product photos as round stickers with their price */}
              <div key={`${s.key}-v`} className="relative mx-auto h-[360px] w-full max-w-[400px]">
                {s.products.slice(0, 3).map((p, n) => (
                  <LocalizedClientLink key={p.handle} href={`/products/${p.handle}`} aria-label={`${p.title}${p.price ? `, ${p.price}` : ""}`} className={`group absolute ${STICKERS[n]}`}>
                    <span className="block group-data-[moved=true]/hero:motion-safe:animate-kc-pop" style={{ animationDelay: `${0.12 + n * 0.12}s` }}>
                      <span className={`${circle} aspect-square transition-transform duration-500 [transition-timing-function:cubic-bezier(0.16,1,0.3,1)] group-hover:rotate-3 group-hover:scale-[1.06]`}>
                        <Image src={p.thumbnail} alt="" fill sizes="240px" className="rounded-full object-contain p-[16%] mix-blend-multiply" />
                        {p.price && <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border-2 border-blk-ink bg-blk-lime px-3 py-0.5 text-[14px] font-black text-blk-ink">{p.price}</span>}
                      </span>
                    </span>
                  </LocalizedClientLink>
                ))}
              </div>
            </div>
            {/* the shop's slide tabs: a progress bar and a name for every slide, and arrows */}
            <div className="relative z-10 flex items-end gap-3 px-10 pb-5 pt-2">
              <div role="tablist" aria-label={tr("Choose a slide", "স্লাইড বেছে নিন")} className="grid flex-1 gap-3" style={{ gridTemplateColumns: `repeat(${total}, minmax(0, 1fr))` }}>
                {slides.map((x, n) => (
                  <button key={x.key} type="button" role="tab" aria-selected={n === i} aria-label={nameOf(x)} onClick={() => setI(n)} className="group py-2 text-left">
                    <span className="block h-1.5 overflow-hidden rounded-full" style={{ background: light ? "rgba(255,255,255,0.28)" : "rgba(16,32,26,0.22)" }}>
                      <span
                        key={`${i}-${n}`}
                        className={`block h-full origin-left ${n === i && !reduced ? "motion-safe:animate-kc-progress" : ""}`}
                        style={{ background: fg, transform: n < i || (n === i && reduced) ? "scaleX(1)" : n === i ? undefined : "scaleX(0)", animationDuration: `${DURATION}ms`, animationPlayState: paused ? "paused" : "running" }}
                      />
                    </span>
                    <span className={`mt-2 block truncate text-[14px] ${n === i ? "font-black" : "font-semibold group-hover:underline"}`}>{nameOf(x)}</span>
                  </button>
                ))}
              </div>
              <div className="flex shrink-0 gap-2">
                {([-1, 1] as const).map((d) => (
                  <button key={d} type="button" onClick={() => go(d)} aria-label={d === 1 ? tr("Next slide", "পরের স্লাইড") : tr("Previous slide", "আগের স্লাইড")} className={`flex h-11 w-11 items-center justify-center rounded-full border-2 transition-colors ${light ? "border-white hover:bg-white hover:text-blk-ink" : "border-blk-ink hover:bg-blk-ink hover:text-white"}`}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden className={d === -1 ? "rotate-180" : ""}>
                      <path d="M5 12h14M13 6l6 6-6 6" />
                    </svg>
                  </button>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </section>
  )
}
