"use client"

import { useT } from "@lib/i18n/client"
import { themeFor } from "@lib/util/category-theme"
import CtaButton from "@modules/common/components/cta-button"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Image from "next/image"
import { useCallback, useEffect, useRef, useState } from "react"
import BundleTile from "./bundle-tile"
import DealTile from "./deal-tile"
import SupportTile from "./support-tile"
import TrustStrip from "./trust-strip"
import PosterSlider from "./poster-slider"
import type { BundleTileData, CatSlide, CustomSlide, DealTileData, HeroPicture, HeroProduct, PosterSlide } from "./types"

const DURATION = 6500

// the three products of a slide stand side by side on the big circle: the lead product in the middle, in front
const SPOTS = [
  { cls: "left-[32%] bottom-[10%] z-10 w-[36%]", depth: 30 },
  { cls: "left-[14%] bottom-[18%] w-[26%] rotate-[-4deg]", depth: 18 },
  { cls: "right-[14%] bottom-[18%] w-[26%] rotate-[4deg]", depth: 12 },
]
// the owner's own slides take these pale colours in turn (cream, pink, blue, lavender, mint, sage)
const SLIDE_TINTS = ["#FFF1D6", "#FDE2EB", "#DCEFF8", "#EAE6FF", "#DDF3E4", "#E3F4E8"]
// the first slide is the brand's own: pale green, the same tint the supplements category uses
const BRAND_THEME = themeFor("supplements")

type Slide = {
  key: string
  label: string
  /** the pale surface the slide sits on (a category's `tint`) */
  tint: string
  lines: string[]
  sub: string
  actions: React.ReactNode
  visual: React.ReactNode
}

/* ------------------------------------------------------------------ */

/** The home hero on wide screens: a carousel panel, then today's deal and the help card (and a bundle when there is one). */
export default function HeroStage({ featured, featuredPicture = null, customSlides = [], posters = [], cats, deal, bundle }: { featured: HeroProduct[]; featuredPicture?: HeroPicture | null; customSlides?: CustomSlide[]; /** the owner's own pictures for the whole slider: when there are any, they replace the shop's slides */ posters?: PosterSlide[]; cats: CatSlide[]; deal: DealTileData | null; bundle: BundleTileData | null }) {
  const tr = useT()
  const [i, setI] = useState(0)
  const [paused, setPaused] = useState(false)
  // the visitor's own stop button (WCAG 2.2.2: moving content that starts by itself needs a way to stop it)
  const [stopped, setStopped] = useState(false)
  const [reduced, setReduced] = useState(false)
  const stage = useRef<HTMLDivElement>(null)
  const swipe = useRef<{ x: number; y: number } | null>(null)

  useEffect(() => setReduced(window.matchMedia("(prefers-reduced-motion: reduce)").matches), [])
  // entrance animations play when a slide changes, not when the page first loads
  const [moved, setMoved] = useState(false)
  useEffect(() => { if (i !== 0) setMoved(true) }, [i])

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

  // the slide's picture: its products standing on one big pale circle
  // `lead` is the first slide: its middle product is the picture the page paints first (the LCP candidate), so it loads with high priority
  // and eagerly (never lazy together with high). The other slides only mount when shown, so they keep the default priority.
  // A slide with an uploaded picture shows that finished picture (products on their own circle, as keencares.com does) and nothing of ours
  // behind it. `contain` + `object-bottom` keeps the whole picture in the 520 x 504 area, as the live site does.
  const picture = ({ src, optimise }: HeroPicture, lead = false) => (
    <div className="relative mx-auto h-full w-full max-w-full group-data-[moved=true]/hero:motion-safe:animate-kc-pop" style={par(8)}>
      {optimise ? (
        <Image src={src} alt="" fill sizes="520px" {...(lead ? { fetchPriority: "high" as const, loading: "eager" as const } : {})} className="object-contain object-bottom" />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- an address /_next/image may not resize (the owner pasted it from elsewhere)
        <img src={src} alt="" className="absolute inset-0 h-full w-full object-contain object-bottom" />
      )}
    </div>
  )
  const showcase = (products: HeroProduct[], lead = false) => (
    // sized by the height the hero has left (so hero + cards fit one screen), never wider than its column
    <div className="relative isolate mx-auto aspect-square max-h-[560px] max-w-full bg-[var(--tint)] small:h-full">
      {/* --tint is the panel's colour and --circle the lightened circle (both set on the panel). This box is its own stacking context
          painted in the panel colour, and every product (the link, so its transform and pop animation stay inside the blend) is multiplied
          into what is behind it: panel and circle together. The white of a photo then vanishes everywhere, inside and outside the circle. */}
      <span aria-hidden className="absolute inset-[3%] rounded-full bg-[var(--circle)]" style={par(-10)} />
      {products.slice(0, 3).map((p, n) => (
        <LocalizedClientLink key={p.handle} href={`/products/${p.handle}`} aria-label={`${p.title}${p.price ? `, ${p.price}` : ""}`} className={`group absolute mix-blend-multiply ${SPOTS[n].cls}`} style={par(SPOTS[n].depth)}>
          <span className="block group-data-[moved=true]/hero:motion-safe:animate-kc-pop" style={{ animationDelay: `${0.12 + n * 0.12}s` }}>
            <span className="relative block aspect-[3/4] transition-transform duration-500 [transition-timing-function:cubic-bezier(0.16,1,0.3,1)] group-hover:-translate-y-2 group-hover:scale-105">
              <Image src={p.thumbnail} alt="" fill sizes="240px" {...(lead && n === 0 ? { fetchPriority: "high" as const, loading: "eager" as const } : {})} className="object-contain brightness-[1.05]" />
            </span>
            <span aria-hidden className="mx-auto mt-1 block h-3 w-3/4 rounded-full bg-blk-deep/15 blur-md" />
          </span>
        </LocalizedClientLink>
      ))}
    </div>
  )

  const slides: Slide[] = []

  slides.push({
    key: "brand",
    label: "KeenCares",
    tint: BRAND_THEME.tint,
    lines: tr(["Right product,", "right care"], ["সঠিক পণ্য,", "সঠিক যত্ন"]),
    sub: tr("Original supplements, health care and beauty from the USA, UK and Korea.", "আমেরিকা, ইংল্যান্ড ও কোরিয়ার অরিজিনাল সাপ্লিমেন্ট, হেলথকেয়ার ও বিউটি পণ্য।"),
    actions: <CtaButton size="lg" href="#best-sellers">{tr("Shop best sellers", "বেস্ট সেলার কিনুন")}</CtaButton>,
    visual: featuredPicture ? picture(featuredPicture, true) : showcase(featured, true),
  })

  // the owner's own slides (Admin > Banners > "Slide in the big slider") come right after the brand slide
  for (const [n, c] of customSlides.entries()) {
    slides.push({
      key: `slide-${c.id}`,
      label: c.title,
      tint: SLIDE_TINTS[n % SLIDE_TINTS.length],
      lines: [c.title],
      sub: "",
      actions: c.link ? <CtaButton size="lg" href={c.link}>{c.button || tr("Shop now", "এখনই কিনুন")}</CtaButton> : null,
      visual: picture(c.picture),
    })
  }

  for (const c of cats) {
    const parts = c.name.split(" & ")
    slides.push({
      key: c.handle,
      label: c.name,
      tint: c.theme.tint,
      lines: parts.length > 1 ? [parts[0] + " &", parts[1]] : [c.name],
      sub: c.description || "",
      actions: <CtaButton size="lg" href={`/categories/${c.handle}`}>{tr(`Shop ${c.name}`, `${c.name} কিনুন`)}</CtaButton>,
      visual: c.picture ? picture(c.picture) : showcase(c.products),
    })
  }

  const total = slides.length
  const go = useCallback((d: 1 | -1) => setI((n) => (n + d + total) % total), [total])
  useEffect(() => {
    if (paused || stopped || reduced || total < 2) return
    const id = setTimeout(() => go(1), DURATION)
    return () => clearTimeout(id)
  }, [i, paused, stopped, reduced, go, total])

  if (!total && !posters.length) return null
  const slide = slides[Math.min(i, total - 1)]

  // under the hero: today's deal, a bundle when there is one, and always the way to talk to a person
  const tiles = [
    deal && <DealTile key="deal" deal={deal} />,
    bundle && <BundleTile key="bundle" bundle={bundle} />,
    <SupportTile key="support" />,
  ].filter(Boolean)
  // the deal card is a little wider than the help card (about 52 / 48), as in the design
  const cols = tiles.length >= 3 ? "small:grid-cols-[1.3fr_1fr_1fr]" : tiles.length === 2 ? "small:grid-cols-[29fr_28fr]" : ""

  return (
    <section aria-label={tr("Featured", "বাছাই করা")} className="pb-6 pt-4">
      <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-4 px-6 small:gap-6">
        {posters.length ? (
          <PosterSlider slides={posters} />
        ) : (
          <div
            ref={stage}
            data-moved={moved}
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
            className="group/hero kc-light kc-dim relative isolate flex flex-col overflow-hidden rounded-[36px] text-blk-deep outline-none transition-colors duration-700 ease-out focus-visible:ring-4 focus-visible:ring-blk-green small:h-[512px]"
            style={{ background: slide.tint, ["--tint" as string]: slide.tint, ["--circle" as string]: `color-mix(in srgb, ${slide.tint} 40%, white)` }}
          >
            <div className="grid flex-1 grid-cols-1 items-center gap-6 px-8 pt-8 small:min-h-0 small:grid-cols-[minmax(0,1fr)_520px] small:px-16 small:pt-0">
              {/* the slide is announced when the visitor changes it, never while it changes by itself every few seconds */}
              <div key={slide.key} className="relative z-10 self-center" aria-live={stopped || reduced ? "polite" : "off"}>
                {/* not an <h1>: the phone title above is the page's one <h1>; this is the same title for wide screens */}
                <p role="heading" aria-level={1} className={`kc-shout ${/[ঀ-৿]/.test(slide.lines[0]) ? "kc-bn" : ""} text-[56px] small:text-[clamp(56px,7.2vw,104px)]`} style={{ lineHeight: 0.923 }}>
                  {slide.lines.map((line, n) => (
                    <span key={n} className="-mt-[0.14em] block overflow-hidden pb-[0.08em] pt-[0.14em]">
                      <span className="block group-data-[moved=true]/hero:motion-safe:animate-kc-line-up" style={{ animationDelay: `${0.06 + n * 0.1}s` }}>{line}</span>
                    </span>
                  ))}
                </p>
                {slide.sub && <p className="mt-4 line-clamp-2 max-w-[34rem] text-[20px] font-medium leading-relaxed text-blk-ink small:text-[22px] group-data-[moved=true]/hero:motion-safe:animate-kc-fade-up" style={{ animationDelay: "0.25s" }}>{slide.sub}</p>}
                <div className="mt-6 flex flex-wrap gap-3 group-data-[moved=true]/hero:motion-safe:animate-kc-fade-up" style={{ animationDelay: "0.35s" }}>{slide.actions}</div>
              </div>
              <div key={`${slide.key}-v`} className="min-h-0 self-center small:h-[504px] small:w-[520px]">{slide.visual}</div>
            </div>

            {total > 1 && (
              <div className="absolute inset-x-8 bottom-4 z-10 flex items-center gap-4 small:inset-x-16">
                <div role="tablist" aria-label={tr("Choose a slide", "স্লাইড বেছে নিন")} className="flex gap-2">
                  {slides.map((s, n) => (
                    <button key={s.key} role="tab" aria-selected={n === i} aria-label={s.label} onClick={() => setI(n)} className="group w-12 py-3">
                      <span className="block h-1.5 overflow-hidden rounded-full bg-blk-deep/20">
                        <span
                          key={`${i}-${n}`}
                          className={`block h-full origin-left bg-blk-deep ${n === i && !reduced ? "motion-safe:animate-kc-progress" : ""}`}
                          style={{ transform: n < i || (n === i && reduced) ? "scaleX(1)" : n === i ? undefined : "scaleX(0)", animationDuration: `${DURATION}ms`, animationPlayState: paused || stopped ? "paused" : "running" }}
                        />
                      </span>
                    </button>
                  ))}
                </div>
                <div className="ml-auto flex shrink-0 gap-2">
                  {!reduced && (
                    <button type="button" onClick={() => setStopped((v) => !v)} aria-pressed={stopped} aria-label={stopped ? tr("Play slides", "স্লাইড চালু করুন") : tr("Pause slides", "স্লাইড থামান")} className="flex h-11 w-11 items-center justify-center rounded-full bg-white/80 text-blk-deep transition-colors hover:bg-white">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                        {stopped ? <path d="M7 4.5v15l12-7.5z" /> : <path d="M6 4h4v16H6zM14 4h4v16h-4z" />}
                      </svg>
                    </button>
                  )}
                  {([-1, 1] as const).map((d) => (
                    <button key={d} type="button" onClick={() => go(d)} aria-label={d === 1 ? tr("Next slide", "পরের স্লাইড") : tr("Previous slide", "আগের স্লাইড")} className="flex h-11 w-11 items-center justify-center rounded-full bg-white/80 text-blk-deep transition-colors hover:bg-white">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden className={d === -1 ? "rotate-180" : ""}>
                        <path d="M5 12h14M13 6l6 6-6 6" />
                      </svg>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

        )}

        {/* ---------------- Cards under the hero ---------------- */}
        <div className={`grid gap-4 small:gap-6 ${cols}`}>{tiles}</div>
      </div>

      <TrustStrip />
    </section>
  )
}
