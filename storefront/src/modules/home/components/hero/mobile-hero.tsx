"use client"

import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Icon, IconName } from "@modules/common/icons/kc-icons"
import QuickAdd from "@modules/products/components/quick-add"
import Image from "next/image"
import { ReactNode, useEffect, useRef, useState } from "react"
import type { BundleTileData, DealTileData, FeaturedProduct } from "./hero-stage"

const bleed = "-mx-4 px-4 xsmall:-mx-6 xsmall:px-6 scroll-px-4 xsmall:scroll-px-6"
// fills the screen between the header (128px), the tab bar (56px + safe area) and the dots row
const FULL = "min-h-[max(520px,calc(100svh-128px-56px-env(safe-area-inset-bottom)-34px))]"
const GAP = 12

const TRUST: { icon: IconName; t: string }[] = [
  { icon: "shield", t: "100% original" },
  { icon: "calendar", t: "Fresh expiry" },
  { icon: "cash", t: "Cash on delivery" },
  { icon: "return", t: "Easy returns" },
]

function Shell({ bg, fg, blob, label, children }: { bg: string; fg: string; blob: string; label: string; children: ReactNode }) {
  return (
    <div
      role="group"
      aria-roledescription="slide"
      aria-label={label}
      className={`kc-light relative isolate flex ${FULL} flex-col overflow-hidden rounded-[28px] border-2 border-blk-ink p-5 shadow-[4px_4px_0_rgb(var(--kc-shadow))]`}
      style={{ background: bg, color: fg }}
    >
      <span aria-hidden className="absolute -right-20 top-[30%] -z-10 h-[300px] w-[300px] rounded-full" style={{ background: blob }} />
      {children}
    </div>
  )
}

function Head({ lines, sub, first }: { lines: string[]; sub?: string; first?: boolean }) {
  const T = first ? "h1" : "h2"
  return (
    <>
      <T className={`kc-shout ${/[ঀ-৿]/.test(lines[0]) ? "kc-bn" : ""} text-[52px] xsmall:text-[58px]`}>
        {lines.map((line, n) => (
          <span key={n} className="-mt-[0.14em] block overflow-hidden pb-[0.08em] pt-[0.14em]">
            <span className="block motion-safe:animate-kc-line-up" style={{ animationDelay: `${0.05 + n * 0.1}s` }}>{line}</span>
          </span>
        ))}
      </T>
      {sub && <p className="mt-3 line-clamp-3 max-w-[19rem] text-[16px] font-semibold leading-snug">{sub}</p>}
    </>
  )
}

function Cta({ href, label, onInk }: { href: string; label: string; onInk?: boolean }) {
  return (
    <div className="mt-3 flex gap-2">
      <LocalizedClientLink
        href={href}
        className={`flex h-14 min-w-0 flex-1 items-center justify-between rounded-full border-2 border-blk-ink pl-5 pr-1.5 text-[16px] font-bold shadow-[3px_3px_0_rgba(0,0,0,0.25)] active:translate-y-0.5 ${onInk ? "bg-blk-lime text-blk-ink" : "bg-blk-ink text-white"}`}
      >
        <span className="truncate">{label}</span>
        <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${onInk ? "bg-blk-ink text-blk-lime" : "bg-blk-lime text-blk-ink"}`} aria-hidden>→</span>
      </LocalizedClientLink>
      <LocalizedClientLink href="/store" className="flex h-14 shrink-0 items-center rounded-full border-2 border-current px-5 text-[16px] font-bold active:opacity-70">
        All
      </LocalizedClientLink>
    </div>
  )
}

const circle = "relative block rounded-full border-2 border-blk-ink bg-white shadow-[6px_8px_0_rgba(16,32,26,0.28)]"
const pill = "absolute rounded-full border-2 border-blk-ink bg-blk-lime px-3.5 py-1 text-[17px] font-black text-blk-ink"

export default function MobileHero({
  featured,
  deal,
  bundle,
}: {
  featured: FeaturedProduct[]
  deal: DealTileData | null
  bundle: BundleTileData | null
}) {
  const track = useRef<HTMLUListElement>(null)
  const paused = useRef(false)
  const [idx, setIdx] = useState(0)

  const slides: { key: string; node: ReactNode }[] = []

  // one best seller per slide: photo, name, price and a way to buy, like the deal slide
  featured.slice(0, 3).forEach((p, n) =>
    slides.push({
      key: p.handle,
      node: (
        <Shell bg={p.theme.bg} fg={p.theme.fg} blob={p.theme.accent} label={p.title}>
          <span data-product-card className="contents">
            {n === 0 && <h1 className="sr-only">KeenCares: original supplements, health care and beauty in Bangladesh</h1>}
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full border-2 border-blk-ink bg-white px-2.5 py-0.5 text-[12px] font-black uppercase tracking-wide text-blk-ink">Best seller</span>
              {p.percent > 0 && <span className="rounded-full border-2 border-blk-ink bg-blk-lime px-2.5 py-0.5 text-[12px] font-black text-blk-ink">−{p.percent}%</span>}
            </div>
            <h2 className="kc-shout mt-3 line-clamp-3 text-[32px] leading-[0.98] xsmall:text-[36px]">{p.title}</h2>
            <div className="relative flex min-h-[180px] flex-1 items-center justify-center py-3">
              <LocalizedClientLink href={`/products/${p.handle}`} aria-label={p.title} className="relative block aspect-square w-[min(58vw,230px)] active:scale-95 motion-safe:animate-kc-pop">
                <span className={`${circle} h-full w-full`}>
                  <Image src={p.thumbnail} alt="" fill sizes="230px" priority={n === 0} className="rounded-full object-contain p-[16%] mix-blend-multiply" />
                </span>
              </LocalizedClientLink>
            </div>
            <p className="flex flex-wrap items-baseline gap-x-2">
              <span className="kc-shout text-[40px] leading-none">{p.price}</span>
              {p.percent > 0 && <s className="text-[15px] font-semibold">{p.original}</s>}
              {p.percent > 0 && <span className="text-[14px] font-bold">save {p.save}</span>}
            </p>
            <div className="mt-3 flex gap-2">
              {p.variantId ? (
                <div className="flex h-14 flex-1 items-center justify-between rounded-full border-2 border-blk-ink bg-blk-ink pl-5 pr-1.5 text-[16px] font-bold text-white">
                  Add to bag
                  <QuickAdd variantId={p.variantId} title={p.title} />
                </div>
              ) : (
                <LocalizedClientLink href={`/products/${p.handle}`} className="flex h-14 flex-1 items-center justify-center rounded-full border-2 border-blk-ink bg-blk-ink text-[16px] font-bold text-white">Choose options →</LocalizedClientLink>
              )}
              <LocalizedClientLink href={`/products/${p.handle}`} className="flex h-14 shrink-0 items-center rounded-full border-2 border-current px-5 text-[16px] font-bold active:opacity-70">View</LocalizedClientLink>
            </div>
          </span>
        </Shell>
      ),
    })
  )

  // nothing to feature (an empty catalogue): the brand line stands in
  if (!featured.length)
  slides.push({
    key: "brand",
    node: (
      <Shell bg="#00873F" fg="#FFFFFF" blob="#BDEB3B" label="KeenCares">
        <Head first lines={["সঠিক পণ্য,", "সঠিক যত্ন"]} sub="Original supplements, health care and beauty from the USA, UK and Korea." />
        <div className="flex-1" />
        <Cta href="#best-sellers" label="Shop best sellers" />
      </Shell>
    ),
  })

  if (deal)
    slides.push({
      key: "deal",
      node: (
        <Shell bg="#BDEB3B" fg="#10201A" blob="#FFFFFF" label="Top deal today">
          <span data-product-card className="contents">
            <Head lines={[`−${deal.percent}%`, "Top deal"]} sub={deal.title} />
            <div className="relative flex min-h-[200px] flex-1 items-center justify-center py-4">
              <LocalizedClientLink href={`/products/${deal.handle}`} aria-label={deal.title} className="relative block aspect-square w-[min(58vw,230px)] rotate-[4deg] active:scale-95 motion-safe:animate-kc-pop">
                <span className={`${circle} h-full w-full`}>
                  <Image src={deal.thumbnail} alt="" fill sizes="230px" className="rounded-full object-contain p-[16%] mix-blend-multiply" />
                </span>
                <span className={`${pill} -bottom-2 right-2 flex items-baseline gap-1.5`}>
                  {deal.price} <s className="text-[12px] font-semibold">{deal.original}</s>
                </span>
              </LocalizedClientLink>
            </div>
            <p className="text-[14px] font-bold">You save {deal.save}</p>
            <div className="mt-3 flex gap-2">
              {deal.variantId ? (
                <div className="flex h-14 flex-1 items-center justify-between rounded-full border-2 border-blk-ink bg-blk-ink pl-5 pr-1.5 text-[16px] font-bold text-white">
                  Add to bag
                  <QuickAdd variantId={deal.variantId} title={deal.title} />
                </div>
              ) : (
                <LocalizedClientLink href={`/products/${deal.handle}`} className="flex h-14 flex-1 items-center justify-center rounded-full border-2 border-blk-ink bg-blk-ink text-[16px] font-bold text-white">View deal →</LocalizedClientLink>
              )}
              <LocalizedClientLink href="/store?sortBy=price_asc" className="flex h-14 shrink-0 items-center rounded-full border-2 border-current px-5 text-[16px] font-bold active:opacity-70">More</LocalizedClientLink>
            </div>
          </span>
        </Shell>
      ),
    })

  if (bundle)
    slides.push({
      key: "bundle",
      node: (
        <Shell bg="#10201A" fg="#FFFFFF" blob="#00873F" label="Bundles">
          <Head lines={[`Save ${bundle.percent}%`, "on bundles"]} sub={`${bundle.title} bundle, ${bundle.total}`} />
          <div className="relative flex min-h-[200px] flex-1 items-center justify-center py-4">
            <div className="flex -space-x-8">
              {bundle.images.map((src, n) => (
                <span key={src} className={`${circle} h-[min(34vw,130px)] w-[min(34vw,130px)] motion-safe:animate-kc-pop`} style={{ rotate: `${(n - 1) * 8}deg`, zIndex: 3 - n, animationDelay: `${0.1 + n * 0.1}s` }}>
                  <Image src={src} alt="" fill sizes="130px" className="rounded-full object-contain p-[16%] mix-blend-multiply" />
                </span>
              ))}
            </div>
          </div>
          <p className="text-[14px]"><b className="text-[22px]">{bundle.total}</b> <s className="opacity-60">{bundle.original}</s></p>
          <Cta onInk href="/bundles" label={bundle.count > 1 ? `${bundle.count} bundles` : "See bundle"} />
        </Shell>
      ),
    })

  const step = () => {
    const first = track.current?.children[0] as HTMLElement | undefined
    return first ? first.offsetWidth + GAP : 1
  }
  const onScroll = () => {
    const el = track.current
    if (el) setIdx(Math.min(slides.length - 1, Math.max(0, Math.round(el.scrollLeft / step()))))
  }
  const goTo = (n: number) => track.current?.scrollTo({ left: n * step(), behavior: "smooth" })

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

  return (
    <div className="small:hidden pb-1 pt-3">
      <section aria-label="Featured" aria-roledescription="carousel" className="content-container">
        <ul
          ref={track}
          onScroll={onScroll}
          onTouchStart={() => (paused.current = true)}
          className={`${bleed} flex gap-3 overflow-x-auto no-scrollbar snap-x snap-mandatory pb-2 pr-4`}
        >
          {slides.map((s) => (
            <li key={s.key} className="w-[calc(100%-20px)] shrink-0 snap-center">{s.node}</li>
          ))}
        </ul>
        {slides.length > 1 && (
          <div className="mt-1 flex justify-center gap-1" role="tablist" aria-label="Choose a slide">
            {slides.map((s, n) => (
              <button key={s.key} role="tab" aria-selected={n === idx} aria-label={`Slide ${n + 1}`} onClick={() => { paused.current = true; goTo(n) }} className="flex h-11 min-w-6 items-center justify-center px-1">
                <span className={`block h-1.5 rounded-full transition-all duration-300 ${n === idx ? "w-5 bg-blk-ink" : "w-1.5 bg-blk-ink/25"}`} />
              </button>
            ))}
          </div>
        )}
      </section>

      {/* trust chips */}
      <div className="content-container mt-4">
        <ul tabIndex={0} aria-label="Why shop with us" className={`${bleed} flex gap-2 overflow-x-auto no-scrollbar`}>
          {TRUST.map((x) => (
            <li key={x.t} className="flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-blk-paper px-3.5 text-[13px] font-semibold">
              <Icon name={x.icon} size={16} className="text-blk-leaf" />
              {x.t}
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
