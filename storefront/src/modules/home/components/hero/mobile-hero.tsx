"use client"

import type { NavPill } from "@lib/data/promo-pills"
import { useT } from "@lib/i18n/client"
import { themeFor } from "@lib/util/category-theme"
import CtaButton from "@modules/common/components/cta-button"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { pillClass } from "@modules/common/components/pill"
import { Icon } from "@modules/common/icons/kc-icons"
import QuickAdd from "@modules/products/components/quick-add"
import Image from "next/image"
import { ReactNode, useEffect, useRef, useState } from "react"
import PosterSlider from "./poster-slider"
import type { BundleTileData, CatSlide, CustomSlide, DealTileData, HeroPicture, HeroProduct, PosterSlide } from "./types"

const bleed = "-mx-4 px-4 xsmall:-mx-6 xsmall:px-6 scroll-px-4 xsmall:scroll-px-6"
const GAP = 12
const BRAND_TINT = themeFor("supplements").tint

export type HeroCategory = { handle: string; name: string; thumbnail: string; tint: string }

/**
 * One banner of the phone carousel, in the same look as the desktop hero: a soft panel in the category's pale colour, a lighter
 * circle behind the products, deep-green words and one dark call to action. `dark` is the deep-green version (bundles).
 */
function Banner({ tint, dark = false, label, children, visual, ownPicture = false }: { tint: string; dark?: boolean; label: string; children: ReactNode; visual: ReactNode; ownPicture?: boolean }) {
  return (
    <div
      role="group"
      aria-roledescription="slide"
      aria-label={label}
      className={`kc-light kc-dim relative isolate grid h-[200px] grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] items-center gap-2 overflow-hidden rounded-[24px] p-5 ${dark ? "bg-blk-deep text-white" : "text-blk-deep"}`}
      style={dark ? undefined : { background: tint, ["--circle" as string]: `color-mix(in srgb, ${tint} 40%, white)` }}
    >
      {/* an uploaded picture brings its own circle */}
      {!ownPicture && <span aria-hidden className={`absolute -right-14 top-1/2 -z-10 h-[230px] w-[230px] -translate-y-1/2 rounded-full ${dark ? "bg-white/10" : "bg-[var(--circle)]"}`} />}
      <div className="flex h-full min-w-0 flex-col justify-center gap-2">{children}</div>
      <div className="relative flex h-full items-center justify-center">{visual}</div>
    </div>
  )
}

/** A slide's headline: a second-level heading, the home page's one <h1> is the line at the top of the page (page.tsx). */
function Head({ lines }: { lines: string[] }) {
  return (
    <h2 className={`kc-shout ${/[ঀ-৿]/.test(lines[0]) ? "kc-bn" : ""} text-[32px]`}>
      {lines.map((line, n) => (
        <span key={n} className="-mt-[0.14em] block overflow-hidden pb-[0.08em] pt-[0.14em]">
          <span className="block motion-safe:animate-kc-line-up" style={{ animationDelay: `${0.05 + n * 0.1}s` }}>{line}</span>
        </span>
      ))}
    </h2>
  )
}

/** A product photo as a soft white disc, no outline. */
const disc = "relative block shrink-0 rounded-full bg-white shadow-[0_6px_14px_rgba(14,40,26,0.14)]"
// `lead` is the first slide on a phone: its first photo is the picture the page paints first (the LCP candidate), so it loads eagerly
// with high priority instead of lazily. The photo is a 96px thumbnail, so a computer, which hides this hero, pays almost nothing for it.
const Photos = ({ items, size = 80, lead = false }: { items: HeroProduct[]; size?: number; lead?: boolean }) => (
  <div className="flex -space-x-3">
    {items.slice(0, 2).map((p, n) => (
      <LocalizedClientLink key={p.handle} href={`/products/${p.handle}`} aria-label={`${p.title}${p.price ? `, ${p.price}` : ""}`} className={`${disc} motion-safe:animate-kc-pop active:scale-95`} style={{ width: size, height: size, rotate: `${n ? 6 : -6}deg`, marginTop: n ? 28 : 0, animationDelay: `${0.1 + n * 0.1}s` }}>
        <Image src={p.thumbnail} alt="" fill sizes="96px" {...(lead && n === 0 ? { fetchPriority: "high" as const, loading: "eager" as const } : {})} className="rounded-full object-contain p-[14%] mix-blend-multiply" />
      </LocalizedClientLink>
    ))}
  </div>
)

/** The slide's finished picture, filling the right half of the banner (the first slide's is the phone's LCP picture, so it loads eagerly). */
const Picture = ({ picture: { src, optimise }, lead = false }: { picture: HeroPicture; lead?: boolean }) => (
  <div className="relative h-full w-full">
    {optimise ? (
      <Image src={src} alt="" fill sizes="160px" {...(lead ? { fetchPriority: "high" as const, loading: "eager" as const } : {})} className="object-contain object-bottom" />
    ) : (
      // eslint-disable-next-line @next/next/no-img-element -- an address /_next/image may not resize (the owner pasted it from elsewhere)
      <img src={src} alt="" className="absolute inset-0 h-full w-full object-contain object-bottom" />
    )}
  </div>
)

export default function MobileHero({
  featured,
  featuredPicture = null,
  customSlides = [],
  posters = [],
  deal,
  bundle,
  categories,
  cats = [],
  pills = [],
}: {
  /** category banners: the same slides the desktop hero shows */
  cats?: CatSlide[]
  featured: HeroProduct[]
  /** the owner's picture for the first slide (none = draw the featured products) */
  featuredPicture?: HeroPicture | null
  /** the owner's own slides, shown right after the brand slide */
  customSlides?: CustomSlide[]
  /** the owner's own pictures for the whole slider: when there are any, they replace the shop's slides */
  posters?: PosterSlide[]
  deal: DealTileData | null
  bundle: BundleTileData | null
  categories: HeroCategory[]
  /** promo pills (Winter, ...): drawn first in the category row, the way the computer header draws them ahead of the categories */
  pills?: NavPill[]
}) {
  const t = useT()
  const track = useRef<HTMLUListElement>(null)
  const paused = useRef(false)
  const [idx, setIdx] = useState(0)

  const slides: { key: string; node: ReactNode }[] = []

  slides.push({
    key: "brand",
    node: (
      <Banner tint={BRAND_TINT} label="KeenCares" ownPicture={!!featuredPicture} visual={featuredPicture ? <Picture picture={featuredPicture} lead /> : <Photos items={featured} lead />}>
        <Head lines={t(["Right product,", "right care"], ["সঠিক পণ্য,", "সঠিক যত্ন"])} />
        <p className="text-[14px] font-medium leading-snug text-blk-ink">{t("100% original. Cash on delivery.", "100% অরিজিনাল। ক্যাশ অন ডেলিভারি।")}</p>
        <CtaButton size="sm" href="#best-sellers">{t("Best sellers", "বেস্ট সেলার")}</CtaButton>
      </Banner>
    ),
  })

  for (const [n, c] of customSlides.entries()) {
    slides.push({
      key: `slide-${c.id}`,
      node: (
        <Banner tint={["#FFF1D6", "#FDE2EB", "#DCEFF8", "#EAE6FF", "#DDF3E4", "#E3F4E8"][n % 6]} label={c.title} ownPicture visual={<Picture picture={c.picture} />}>
          <Head lines={[c.title]} />
          {c.link && <CtaButton size="sm" href={c.link}>{c.button || t("Shop now", "এখনই কিনুন")}</CtaButton>}
        </Banner>
      ),
    })
  }

  if (deal)
    slides.push({
      key: "deal",
      node: (
        <span data-product-card className="contents">
          <Banner
            tint="rgb(var(--kc-sage))"
            label={t("Top deal today", "আজকের সেরা অফার")}
            visual={
              // the label carries the badge's own words (when the badge is shown), so voice control can say what it sees
              <LocalizedClientLink href={`/products/${deal.handle}`} aria-label={deal.showPill ? `${t(`${deal.percent}% Off`, `${deal.percent}% ছাড়`)}, ${deal.title}` : deal.title} className={`${disc} h-[120px] w-[120px] rotate-[4deg] active:scale-95`}>
                <Image src={deal.thumbnail} alt="" fill sizes="130px" className="rounded-full object-contain p-[14%] mix-blend-multiply" />
                {deal.showPill && <span className="absolute -left-3 -top-1 -rotate-[8deg] rounded-full border-2 border-blk-ink bg-blk-sticker px-2.5 py-0.5 text-[14px] font-extrabold text-blk-ink">{t(`${deal.percent}% Off`, `${deal.percent}% ছাড়`)}</span>}
              </LocalizedClientLink>
            }
          >
            <p className="text-[12px] font-extrabold uppercase tracking-[0.08em]">{t("Top deal today", "আজকের সেরা অফার")}</p>
            <h2 className="line-clamp-2 text-[16px] font-bold leading-snug text-blk-ink">{deal.title}</h2>
            <p className="flex items-baseline gap-1.5"><b className="text-[26px] font-extrabold leading-none">{deal.price}</b> <s className="text-[14px] font-medium text-blk-ink/70">{deal.original}</s></p>
            {deal.variantId ? (
              <div data-track-item={deal.track}><QuickAdd variantId={deal.variantId} title={deal.title} /></div>
            ) : (
              <CtaButton size="sm" href={`/products/${deal.handle}`}>{t("View deal", "অফার দেখুন")}</CtaButton>
            )}
          </Banner>
        </span>
      ),
    })

  if (bundle)
    slides.push({
      key: "bundle",
      node: (
        <Banner
          tint=""
          dark
          label={t("Bundles", "কম্বো অফার")}
          visual={
            <div className="flex -space-x-7">
              {bundle.images.slice(0, 2).map((src, n) => (
                <span key={src} className={`${disc} h-[84px] w-[84px] motion-safe:animate-kc-pop`} style={{ rotate: `${n ? 8 : -8}deg`, marginTop: n ? 24 : 0 }}>
                  <Image src={src} alt="" fill sizes="90px" className="rounded-full object-contain p-[14%] mix-blend-multiply" />
                </span>
              ))}
            </div>
          }
        >
          <Head lines={t([`Save ${bundle.percent}%`, "on bundles"], [`কম্বোতে`, `${bundle.percent}% সাশ্রয়`])} />
          <p className="truncate text-[14px] font-medium text-white/90">{bundle.title}, {bundle.total}</p>
          <LocalizedClientLink href="/bundles" className={pillClass({ variant: "lime", size: "sm", className: "w-fit gap-1.5 active:translate-y-0.5" })}>
            {bundle.count > 1 ? t(`${bundle.count} bundles`, `${bundle.count}টি কম্বো`) : t("See bundle", "কম্বো দেখুন")} <span aria-hidden>→</span>
          </LocalizedClientLink>
        </Banner>
      ),
    })

  for (const c of cats) {
    const parts = c.name.split(" & ")
    slides.push({
      key: c.handle,
      node: (
        <Banner tint={c.theme.tint} label={c.name} ownPicture={!!c.picture} visual={c.picture ? <Picture picture={c.picture} /> : <Photos items={c.products} />}>
          <Head lines={parts.length > 1 ? [parts[0] + " &", parts[1]] : [c.name]} />
          {c.description && <p className="line-clamp-2 text-[14px] font-medium leading-snug text-blk-ink">{c.description}</p>}
          <CtaButton size="sm" href={`/categories/${c.handle}`}>{t("Shop now", "এখনই কিনুন")}</CtaButton>
        </Banner>
      ),
    })
  }

  const step = () => {
    const first = track.current?.children[0] as HTMLElement | undefined
    return first ? first.offsetWidth + GAP : 1
  }
  const onScroll = () => {
    const el = track.current
    if (el) setIdx(Math.min(slides.length - 1, Math.max(0, Math.round(el.scrollLeft / step()))))
  }

  // autoplay until the visitor touches the carousel; off for reduced motion
  useEffect(() => {
    if (slides.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const id = setInterval(() => {
      const el = track.current
      if (!el || paused.current) return
      const s = step()
      el.scrollTo({ left: ((Math.round(el.scrollLeft / s) + 1) % slides.length) * s, behavior: "smooth" })
    }, 6000)
    return () => clearInterval(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slides.length])

  // Phone home, laid out like a shopping app: a short banner carousel, the categories as a row of round
  // tiles, then the page's product rails, so something to buy is on the first screen.
  return (
    <div className="small:hidden pb-1 pt-3">
      {posters.length ? (
        <section className="content-container">
          <PosterSlider slides={posters} />
        </section>
      ) : (
        <section aria-label={t("Featured", "বাছাই করা")} aria-roledescription="carousel" className="content-container">
          <ul
            ref={track}
            onScroll={onScroll}
            onTouchStart={() => (paused.current = true)}
            className={`${bleed} flex gap-3 overflow-x-auto no-scrollbar snap-x snap-mandatory pr-4`}
          >
            {slides.map((s) => (
              <li key={s.key} className="w-[calc(100%-20px)] shrink-0 snap-center">{s.node}</li>
            ))}
          </ul>
          {slides.length > 1 && (
            <div className="mt-2.5 flex justify-center gap-1" aria-hidden>
              {slides.map((s, n) => (
                <span key={s.key} className={`block h-1.5 rounded-full transition-all duration-300 ${n === idx ? "w-5 bg-blk-deep dark:bg-blk-ink" : "w-1.5 bg-blk-ink/25"}`} />
              ))}
            </div>
          )}
        </section>
      )}

      {categories.length > 0 && (
        <nav aria-label={t("Shop by category", "ক্যাটাগরি দেখে কিনুন")} className="content-container mt-4">
          <div className="mb-2 flex items-center justify-between gap-3">
            <h2 className="text-[16px] font-bold text-blk-deep dark:text-blk-ink">{t("Shop by category", "ক্যাটাগরি দেখে কিনুন")}</h2>
            <LocalizedClientLink href="/categories" className="kc-hit text-[14px] font-semibold text-blk-leaf underline-offset-4 active:underline">{t("View all", "সব দেখুন")}</LocalizedClientLink>
          </div>
          <ul className={`${bleed} flex gap-3 overflow-x-auto no-scrollbar`}>
            {pills.map((p) => {
              const external = /^https?:\/\//i.test(p.href)
              const tile = (
                <>
                  <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border-2 border-blk-ink bg-blk-lime text-blk-ink transition-transform group-active:scale-95"><Icon name="sparkle" size={26} /></span>
                  <span className="mt-1.5 line-clamp-2 block text-[12px] font-semibold leading-tight">{p.label}</span>
                </>
              )
              return (
                <li key={p.href} className="w-[72px] shrink-0">
                  {external ? (
                    <a href={p.href} target="_blank" rel="noreferrer" className="group block text-center active:opacity-70">{tile}</a>
                  ) : (
                    <LocalizedClientLink href={p.href} className="group block text-center active:opacity-70">{tile}</LocalizedClientLink>
                  )}
                </li>
              )
            })}
            {categories.map((c) => (
              <li key={c.handle} className="w-[72px] shrink-0">
                <LocalizedClientLink href={`/categories/${c.handle}`} className="group block text-center active:opacity-70">
                  <span className="relative mx-auto block h-16 w-16 overflow-hidden rounded-full transition-transform group-active:scale-95" style={{ background: c.tint }}>
                    <Image src={c.thumbnail} alt="" fill sizes="64px" className="object-contain p-2 mix-blend-multiply" />
                  </span>
                  <span className="mt-1.5 line-clamp-2 block text-[12px] font-semibold leading-tight">{c.name}</span>
                </LocalizedClientLink>
              </li>
            ))}
            <li className="w-[72px] shrink-0">
              <LocalizedClientLink href="/categories" className="block text-center active:opacity-70">
                <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-blk-lime text-blk-ink"><Icon name="grid" size={24} /></span>
                <span className="mt-1.5 block text-[12px] font-semibold leading-tight">{t("All", "সব")}</span>
              </LocalizedClientLink>
            </li>
          </ul>
        </nav>
      )}
    </div>
  )
}
