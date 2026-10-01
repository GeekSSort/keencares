"use client"

import { themeFor } from "@lib/util/category-theme"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Icon, IconName } from "@modules/common/icons/kc-icons"
import QuickAdd from "@modules/products/components/quick-add"
import Image from "next/image"
import { useEffect, useRef, useState } from "react"
import type { BundleTileData, DealTileData, Slide } from "./hero-stage"

export type MobileCategory = { handle: string; name: string; thumbnail?: string | null }

const bleed = "-mx-4 px-4 xsmall:-mx-6 xsmall:px-6 scroll-px-4 xsmall:scroll-px-6"
const onDark = (hex: string) => hex === "#FFFFFF" || hex === "#009245" || hex === "#2447F5" || hex === "#7C4DFF" || hex === "#5B1A4F"

const TRUST: { icon: IconName; t: string }[] = [
  { icon: "shield", t: "100% original" },
  { icon: "calendar", t: "Fresh expiry" },
  { icon: "cash", t: "Cash on delivery" },
  { icon: "return", t: "Easy returns" },
]

export default function MobileHero({
  slides,
  categories,
  deal,
  bundle,
}: {
  slides: Slide[]
  categories: MobileCategory[]
  deal: DealTileData | null
  bundle: BundleTileData | null
}) {
  const track = useRef<HTMLUListElement>(null)
  const paused = useRef(false)
  const [idx, setIdx] = useState(0)

  const onScroll = () => {
    const el = track.current
    if (!el) return
    const first = el.children[0] as HTMLElement | undefined
    const step = first ? first.offsetWidth + 12 : el.clientWidth
    setIdx(Math.min(slides.length - 1, Math.max(0, Math.round(el.scrollLeft / step))))
  }

  useEffect(() => {
    if (slides.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const id = setInterval(() => {
      const el = track.current
      if (!el || paused.current) return
      const first = el.children[0] as HTMLElement
      const step = first.offsetWidth + 12
      const cur = Math.round(el.scrollLeft / step)
      el.scrollTo({ left: ((cur + 1) % slides.length) * step, behavior: "smooth" })
    }, 5500)
    return () => clearInterval(id)
  }, [slides.length])

  const hold = () => {
    paused.current = true
  }

  return (
    <div className="small:hidden pb-1 pt-2">
      {/* category icon row */}
      <div className="content-container">
        <ul className={`${bleed} flex gap-4 overflow-x-auto no-scrollbar snap-x pb-1`}>
          {categories.map((c) => {
            const t = themeFor(c.handle)
            return (
              <li key={c.handle} className="w-16 shrink-0 snap-start">
                <LocalizedClientLink href={`/categories/${c.handle}`} className="flex flex-col items-center gap-1.5 active:opacity-60">
                  <span className="relative flex h-16 w-16 items-center justify-center rounded-full" style={{ background: t.bg }}>
                    {c.thumbnail ? (
                      <span className="relative h-[42px] w-[42px] rounded-full bg-white">
                        <Image src={c.thumbnail} alt="" fill sizes="42px" className="rounded-full object-contain p-1.5 mix-blend-multiply" />
                      </span>
                    ) : (
                      <span style={{ color: t.fg }}><Icon name="grid" size={24} /></span>
                    )}
                  </span>
                  <span className="line-clamp-2 w-[72px] text-center text-[12px] font-semibold leading-tight text-blk-ink/80">{c.name}</span>
                </LocalizedClientLink>
              </li>
            )
          })}
        </ul>
      </div>

      {/* banner carousel */}
      <section aria-label="Featured" className="content-container mt-4">
        <ul
          ref={track}
          onScroll={onScroll}
          onTouchStart={hold}
          className={`${bleed} flex gap-3 overflow-x-auto no-scrollbar snap-x snap-mandatory`}
        >
          {slides.map((s) => {
            const dark = onDark(s.theme.bg)
            return (
              <li key={s.key} className="w-[calc(100%-32px)] shrink-0 snap-center xsmall:w-[calc(100%-48px)]">
                <div
                  className="relative flex aspect-[16/10] overflow-hidden rounded-2xl"
                  style={{ background: s.theme.bg, color: s.theme.fg }}
                >
                  <span aria-hidden className="absolute -right-10 -top-12 h-44 w-44 rounded-full opacity-90" style={{ background: s.theme.accent }} />
                  <div className="relative z-10 flex w-[58%] flex-col justify-between p-4">
                    <div>
                      <p className={`kc-shout ${/[ঀ-৿]/.test(s.lines[0]) ? "kc-bn" : ""} text-[30px] leading-[0.95]`}>{s.lines.join(" ")}</p>
                      <p className="mt-1.5 line-clamp-1 text-[13px] font-medium opacity-85">{s.sub || s.label}</p>
                    </div>
                    <LocalizedClientLink
                      href={s.cta.href}
                      className={`inline-flex h-9 w-fit items-center rounded-full px-4 text-[13px] font-bold active:scale-[0.98] ${dark ? "bg-white text-blk-ink" : "bg-blk-ink text-white"}`}
                    >
                      {s.cta.label}
                    </LocalizedClientLink>
                  </div>
                  <div className="absolute inset-y-0 right-0 w-[44%]">
                    {s.products.slice(0, 2).map((p, n) => (
                      <span
                        key={p.handle}
                        className={`absolute aspect-square rounded-full bg-white ${n === 0 ? "right-[10%] top-[10%] w-[70%] rotate-[6deg]" : "bottom-[-4%] left-[-6%] w-[52%] rotate-[-8deg]"}`}
                      >
                        <Image src={p.thumbnail} alt={p.title} fill sizes="130px" className="rounded-full object-contain p-[14%] mix-blend-multiply" />
                      </span>
                    ))}
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
        {slides.length > 1 && (
          <div className="mt-2.5 flex justify-center gap-1.5" aria-hidden>
            {slides.map((s, i) => (
              <span key={s.key} className={`h-1.5 rounded-full transition-all duration-300 ${i === idx ? "w-4 bg-blk-ink" : "w-1.5 bg-blk-ink/20"}`} />
            ))}
          </div>
        )}
      </section>

      {/* deal + bundle */}
      {(deal || bundle) && (
        <div className="content-container mt-4">
          <ul className={`${bleed} flex gap-3 overflow-x-auto no-scrollbar snap-x snap-mandatory`}>
            {deal && (
              <li className="relative h-[140px] w-[84%] shrink-0 snap-start overflow-hidden rounded-2xl bg-blk-sun text-blk-ink" data-product-card>
                <LocalizedClientLink href={`/products/${deal.handle}`} className="flex h-full items-center gap-3 p-3.5 active:opacity-80">
                  <span className="relative h-[88px] w-[88px] shrink-0 rounded-full bg-white">
                    <Image src={deal.thumbnail} alt={deal.title} fill sizes="88px" className="rounded-full object-contain p-2.5 mix-blend-multiply" />
                  </span>
                  <span className="min-w-0 pb-9">
                    <span className="block text-[12px] font-extrabold uppercase tracking-wide opacity-70">Top deal · −{deal.percent}%</span>
                    <span className="line-clamp-2 text-[14px] font-bold leading-snug">{deal.title}</span>
                    <span className="mt-1 flex items-baseline gap-2">
                      <span className="kc-shout text-[28px] leading-none">{deal.price}</span>
                      <span className="text-[12px] font-semibold line-through opacity-60">{deal.original}</span>
                    </span>
                  </span>
                </LocalizedClientLink>
                {deal.variantId && (
                  <div className="absolute bottom-3 right-3">
                    <QuickAdd variantId={deal.variantId} title={deal.title} />
                  </div>
                )}
              </li>
            )}
            {bundle && (
              <li className="kc-light h-[140px] w-[84%] shrink-0 snap-start overflow-hidden rounded-2xl bg-blk-ink text-white">
                <LocalizedClientLink href="/bundles" className="relative flex h-full flex-col justify-between p-3.5 active:opacity-80">
                  <span aria-hidden className="absolute -bottom-12 -right-10 h-36 w-36 rounded-full bg-blk-green/60" />
                  <span className="relative">
                    <span className="kc-shout block text-[30px] leading-none text-blk-lime">Save {bundle.percent}%</span>
                    <span className="mt-1 line-clamp-1 block text-[13px] font-semibold text-white/80">{bundle.title} bundle</span>
                  </span>
                  <span className="relative flex items-end justify-between gap-2">
                    <span className="flex -space-x-3">
                      {bundle.images.map((src) => (
                        <span key={src} className="relative h-12 w-12 rounded-full border border-blk-ink bg-white">
                          <Image src={src} alt="" fill sizes="48px" className="rounded-full object-contain p-1.5 mix-blend-multiply" />
                        </span>
                      ))}
                    </span>
                    <span className="flex h-9 items-center gap-1 rounded-full bg-blk-lime px-3.5 text-[13px] font-black text-blk-ink">
                      {bundle.total} <span aria-hidden>→</span>
                    </span>
                  </span>
                </LocalizedClientLink>
              </li>
            )}
          </ul>
        </div>
      )}

      {/* trust chips */}
      <div className="content-container mt-4">
        <ul className={`${bleed} flex gap-2 overflow-x-auto no-scrollbar`}>
          {TRUST.map((x) => (
            <li key={x.t} className="flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-blk-paper px-3.5 text-[13px] font-semibold">
              <Icon name={x.icon} size={16} className="text-blk-green" />
              {x.t}
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
