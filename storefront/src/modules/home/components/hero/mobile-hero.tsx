"use client"

import { useT } from "@lib/i18n/client"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Icon } from "@modules/common/icons/kc-icons"
import QuickAdd from "@modules/products/components/quick-add"
import Image from "next/image"
import { ReactNode, useEffect, useRef, useState } from "react"
import type { BundleTileData, CatSlide, DealTileData, HeroProduct } from "./hero-stage"
import type { FigmaSlide } from "./home-hero"

const bleed = "-mx-4 px-4 xsmall:-mx-6 xsmall:px-6 scroll-px-4 xsmall:scroll-px-6"
const GAP = 12

export type HeroCategory = { handle: string; name: string; thumbnail: string; tint: string }

/** One banner of the phone carousel: words and one action on the left, product photos on the right. */
function Banner({ bg, fg, blob, label, children, visual }: { bg: string; fg: string; blob: string; label: string; children: ReactNode; visual: ReactNode }) {
  return (
    <div
      role="group"
      aria-roledescription="slide"
      aria-label={label}
      className="kc-light relative isolate grid h-[196px] grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] items-center gap-2 overflow-hidden rounded-[24px] border-2 border-blk-ink p-4"
      style={{ background: bg, color: fg }}
    >
      <span aria-hidden className="absolute -right-16 top-1/2 -z-10 h-[220px] w-[220px] -translate-y-1/2 rounded-full" style={{ background: blob }} />
      <div className="flex h-full min-w-0 flex-col justify-center">{children}</div>
      <div className="relative flex h-full items-center justify-center">{visual}</div>
    </div>
  )
}

function Head({ lines, first }: { lines: string[]; first?: boolean }) {
  const T = first ? "h1" : "h2"
  return (
    <T className={`kc-shout ${/[ঀ-৿]/.test(lines[0]) ? "kc-bn" : ""} text-[32px]`}>
      {lines.map((line, n) => (
        <span key={n} className="-mt-[0.14em] block overflow-hidden pb-[0.08em] pt-[0.14em]">
          <span className="block motion-safe:animate-kc-line-up" style={{ animationDelay: `${0.05 + n * 0.1}s` }}>{line}</span>
        </span>
      ))}
    </T>
  )
}

const cta = "mt-3 inline-flex h-11 w-fit items-center gap-1.5 rounded-full border-2 border-blk-ink px-4 text-[14px] font-bold active:translate-y-0.5"
const circle = "relative block shrink-0 rounded-full border-2 border-blk-ink bg-white"

export default function MobileHero({
  featured,
  deal,
  bundle,
  categories,
  cats = [],
  figma,
}: {
  /** the Figma hero slide: when given, the phone shows only this one (the same slide wide screens show) */
  figma?: FigmaSlide | null
  /** category banners: the same slides the desktop hero shows */
  cats?: CatSlide[]
  featured: HeroProduct[]
  deal: DealTileData | null
  bundle: BundleTileData | null
  categories: HeroCategory[]
}) {
  const t = useT()
  const track = useRef<HTMLUListElement>(null)
  const paused = useRef(false)
  const [idx, setIdx] = useState(0)

  const slides: { key: string; node: ReactNode }[] = []

  slides.push({
    key: "brand",
    node: (
      <Banner
        bg="#00873F"
        fg="#FFFFFF"
        blob="#BDEB3B"
        label="KeenCares"
        visual={
          <div className="flex -space-x-3">
            {featured.slice(0, 2).map((p, n) => (
              <LocalizedClientLink key={p.handle} href={`/products/${p.handle}`} aria-label={`${p.title}${p.price ? `, ${p.price}` : ""}`} className={`${circle} h-[76px] w-[76px] motion-safe:animate-kc-pop active:scale-95`} style={{ rotate: `${n ? 6 : -6}deg`, marginTop: n ? 28 : 0, animationDelay: `${0.1 + n * 0.1}s` }}>
                <Image src={p.thumbnail} alt="" fill sizes="96px" className="rounded-full object-contain p-[14%] mix-blend-multiply" />
                {p.price && <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border-2 border-blk-ink bg-blk-lime px-2 text-[12px] font-black text-blk-ink">{p.price}</span>}
              </LocalizedClientLink>
            ))}
          </div>
        }
      >
        <Head first lines={t(["Right product,", "right care"], ["সঠিক পণ্য,", "সঠিক যত্ন"])} />
        <p className="mt-1.5 text-[14px] font-semibold leading-snug">{t("100% original. Cash on delivery.", "100% অরিজিনাল। ক্যাশ অন ডেলিভারি।")}</p>
        <LocalizedClientLink href="#best-sellers" className={`${cta} bg-blk-ink text-white`}>{t("Best sellers", "বেস্ট সেলার")} <span aria-hidden>→</span></LocalizedClientLink>
      </Banner>
    ),
  })

  if (deal)
    slides.push({
      key: "deal",
      node: (
        <span data-product-card className="contents">
          <Banner
            bg="#BDEB3B"
            fg="#10201A"
            blob="#FFFFFF"
            label={t("Top deal today", "আজকের সেরা অফার")}
            visual={
              // the label carries the badge's own words, so voice control can say what it sees
              <LocalizedClientLink href={`/products/${deal.handle}`} aria-label={`${t(`${deal.percent}% Off`, `${deal.percent}% ছাড়`)}, ${deal.title}`} className={`${circle} h-[120px] w-[120px] rotate-[4deg] active:scale-95`}>
                <Image src={deal.thumbnail} alt="" fill sizes="130px" className="rounded-full object-contain p-[14%] mix-blend-multiply" />
                <span className="absolute -left-2 -top-1 rounded-full border-2 border-blk-ink bg-blk-green px-2 text-[14px] font-black text-white">{t(`${deal.percent}% Off`, `${deal.percent}% ছাড়`)}</span>
              </LocalizedClientLink>
            }
          >
            <p className="text-[12px] font-black uppercase tracking-[0.08em]">{t("Top deal today", "আজকের সেরা অফার")}</p>
            <h2 className="mt-1 line-clamp-2 text-[16px] font-bold leading-snug">{deal.title}</h2>
            <p className="mt-1 flex items-baseline gap-1.5"><b className="kc-shout text-[28px]">{deal.price}</b> <s className="text-[14px] font-semibold">{deal.original}</s></p>
            {deal.variantId ? (
              <div className="mt-2"><QuickAdd variantId={deal.variantId} title={deal.title} /></div>
            ) : (
              <LocalizedClientLink href={`/products/${deal.handle}`} className={`${cta} bg-blk-ink text-white`}>{t("View deal", "অফার দেখুন")} <span aria-hidden>→</span></LocalizedClientLink>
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
          bg="#10201A"
          fg="#FFFFFF"
          blob="#00873F"
          label={t("Bundles", "কম্বো অফার")}
          visual={
            <div className="flex -space-x-7">
              {bundle.images.slice(0, 2).map((src, n) => (
                <span key={src} className={`${circle} h-[84px] w-[84px] motion-safe:animate-kc-pop`} style={{ rotate: `${n ? 8 : -8}deg`, marginTop: n ? 24 : 0 }}>
                  <Image src={src} alt="" fill sizes="90px" className="rounded-full object-contain p-[14%] mix-blend-multiply" />
                </span>
              ))}
            </div>
          }
        >
          <Head lines={t([`Save ${bundle.percent}%`, "on bundles"], [`কম্বোতে`, `${bundle.percent}% সাশ্রয়`])} />
          <p className="mt-1.5 truncate text-[14px] font-semibold">{bundle.title}, {bundle.total}</p>
          <LocalizedClientLink href="/bundles" className={`${cta} bg-blk-lime text-blk-ink`}>{bundle.count > 1 ? t(`${bundle.count} bundles`, `${bundle.count}টি কম্বো`) : t("See bundle", "কম্বো দেখুন")} <span aria-hidden>→</span></LocalizedClientLink>
        </Banner>
      ),
    })

  for (const c of cats) {
    const parts = c.name.split(" & ")
    const dark = c.theme.fg === "#FFFFFF"
    slides.push({
      key: c.handle,
      node: (
        <Banner
          bg={c.theme.bg}
          fg={c.theme.fg}
          blob={c.theme.accent}
          label={c.name}
          visual={
            <div className="flex -space-x-3">
              {c.products.slice(0, 2).map((p, n) => (
                <LocalizedClientLink key={p.handle} href={`/products/${p.handle}`} aria-label={`${p.title}${p.price ? `, ${p.price}` : ""}`} className={`${circle} h-[76px] w-[76px] active:scale-95`} style={{ rotate: `${n ? 6 : -6}deg`, marginTop: n ? 28 : 0 }}>
                  <Image src={p.thumbnail} alt="" fill sizes="96px" className="rounded-full object-contain p-[14%] mix-blend-multiply" />
                  {p.price && <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border-2 border-blk-ink bg-blk-lime px-2 text-[12px] font-black text-blk-ink">{p.price}</span>}
                </LocalizedClientLink>
              ))}
            </div>
          }
        >
          <Head lines={parts.length > 1 ? [parts[0] + " &", parts[1]] : [c.name]} />
          {c.description && <p className="mt-1.5 line-clamp-2 text-[14px] font-semibold leading-snug">{c.description}</p>}
          <LocalizedClientLink href={`/categories/${c.handle}`} className={`${cta} ${dark ? "bg-blk-lime text-blk-ink" : "bg-blk-ink text-white"}`}>{t("Shop now", "এখনই কিনুন")} <span aria-hidden>→</span></LocalizedClientLink>
        </Banner>
      ),
    })
  }

  // the Figma slide alone, drawn for a phone: words on the left, the Figma artwork on the right
  const shown: { key: string; node: ReactNode }[] = figma
    ? [
        {
          key: figma.key,
          node: (
            <div role="group" aria-roledescription="slide" aria-label={figma.lines.join(" ")} className="kc-light relative grid h-[196px] grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] items-center gap-1 overflow-hidden rounded-[24px] p-4 text-[#10261a]" style={{ background: figma.bg }}>
              <div className="flex min-w-0 flex-col items-start">
                <h1 className="kc-head text-[30px] leading-[0.95] text-[#0f3a22]">
                  {figma.lines.map((line, n) => (
                    <span key={n} className="block">{line}</span>
                  ))}
                </h1>
                {figma.sub && <p className="mt-1.5 line-clamp-2 text-[14px] font-medium leading-snug">{figma.sub}</p>}
                <LocalizedClientLink href={figma.href} className="relative z-10 mt-3 inline-flex h-11 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#0f3a22] pl-3.5 pr-1.5 text-[14px] font-semibold text-white active:translate-y-0.5">
                  {figma.cta}
                  <span aria-hidden className="flex h-8 w-8 items-center justify-center rounded-full bg-[#ddf55c] text-[#10261a]">→</span>
                </LocalizedClientLink>
              </div>
              <div aria-hidden className="relative h-full">
                <Image src={figma.image} alt="" fill sizes="180px" priority className="object-contain object-bottom" />
              </div>
            </div>
          ),
        },
      ]
    : slides

  const step = () => {
    const first = track.current?.children[0] as HTMLElement | undefined
    return first ? first.offsetWidth + GAP : 1
  }
  const onScroll = () => {
    const el = track.current
    if (el) setIdx(Math.min(shown.length - 1, Math.max(0, Math.round(el.scrollLeft / step()))))
  }

  // autoplay until the visitor touches the carousel; off for reduced motion
  useEffect(() => {
    if (shown.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const id = setInterval(() => {
      const el = track.current
      if (!el || paused.current) return
      const s = step()
      el.scrollTo({ left: ((Math.round(el.scrollLeft / s) + 1) % shown.length) * s, behavior: "smooth" })
    }, 6000)
    return () => clearInterval(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown.length])

  // Phone home, laid out like a shopping app: a short banner carousel, the categories as a row of round
  // tiles, then the page's product rails, so something to buy is on the first screen.
  return (
    <div className="small:hidden pb-1 pt-3">
      <section aria-label={t("Featured", "বাছাই করা")} aria-roledescription="carousel" className="content-container">
        <ul
          ref={track}
          onScroll={onScroll}
          onTouchStart={() => (paused.current = true)}
          className={`${bleed} flex gap-3 overflow-x-auto no-scrollbar snap-x snap-mandatory pr-4`}
        >
          {shown.map((s) => (
            <li key={s.key} className={`${shown.length > 1 ? "w-[calc(100%-20px)]" : "w-full"} shrink-0 snap-center`}>{s.node}</li>
          ))}
        </ul>
        {shown.length > 1 && (
          <div className="mt-2.5 flex justify-center gap-1" aria-hidden>
            {shown.map((s, n) => (
              <span key={s.key} className={`block h-1.5 rounded-full transition-all duration-300 ${n === idx ? "w-5 bg-blk-ink" : "w-1.5 bg-blk-ink/25"}`} />
            ))}
          </div>
        )}
      </section>

      {categories.length > 0 && (
        <nav aria-label={t("Shop by category", "ক্যাটাগরি দেখে কিনুন")} className="content-container mt-4">
          <ul className={`${bleed} flex gap-3 overflow-x-auto no-scrollbar`}>
            {categories.map((c) => (
              <li key={c.handle} className="w-[72px] shrink-0">
                <LocalizedClientLink href={`/categories/${c.handle}`} className="group block text-center active:opacity-70">
                  <span className="relative mx-auto block h-16 w-16 overflow-hidden rounded-full border-2 border-blk-ink transition-transform group-active:scale-95" style={{ background: c.tint }}>
                    <Image src={c.thumbnail} alt="" fill sizes="64px" className="object-contain p-2 mix-blend-multiply" />
                  </span>
                  <span className="mt-1.5 line-clamp-2 block text-[12px] font-semibold leading-tight">{c.name}</span>
                </LocalizedClientLink>
              </li>
            ))}
            <li className="w-[72px] shrink-0">
              <LocalizedClientLink href="/categories" className="block text-center active:opacity-70">
                <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border-2 border-blk-ink bg-blk-lime text-blk-ink"><Icon name="grid" size={24} /></span>
                <span className="mt-1.5 block text-[12px] font-semibold leading-tight">{t("All", "সব")}</span>
              </LocalizedClientLink>
            </li>
          </ul>
        </nav>
      )}
    </div>
  )
}
