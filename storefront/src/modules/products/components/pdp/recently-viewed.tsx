"use client"

import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { useT } from "@lib/i18n/client"
import { useEffect, useState } from "react"

type Seen = { id: string; handle: string; title: string; thumbnail?: string | null; price?: string }
const KEY = "kc_recent"

/** Remembers what this shopper looked at (on their device only) and shows it as a row. */
export default function RecentlyViewed({ current }: { current: Seen }) {
  const t = useT()
  const [items, setItems] = useState<Seen[]>([])
  useEffect(() => {
    let list: Seen[] = []
    try { list = JSON.parse(localStorage.getItem(KEY) || "[]") } catch {}
    setItems(list.filter((p) => p.id !== current.id).slice(0, 10))
    const next = [current, ...list.filter((p) => p.id !== current.id)].slice(0, 16)
    try { localStorage.setItem(KEY, JSON.stringify(next)) } catch {}
  }, [current.id])
  if (!items.length) return null
  const clear = () => {
    try { localStorage.setItem(KEY, JSON.stringify([current])) } catch {}
    setItems([])
  }
  return (
    <>
    {/* phones: compact rail, ~2.2 cards in view */}
    <section className="content-container pb-6 pt-4 small:hidden" aria-labelledby="rv-title-m">
      <div className="mb-3 flex items-end justify-between gap-3">
        <h2 id="rv-title-m" className="kc-shout text-[32px] leading-[0.95]">{t("Recently viewed", "সম্প্রতি দেখেছেন")}</h2>
        <button type="button" onClick={clear} className="-mr-2 inline-flex h-11 shrink-0 items-center rounded-lg px-3 text-[16px] font-semibold text-blk-leaf active:bg-blk-green/10">
          {t("Clear", "মুছুন")}
        </button>
      </div>
      <ul className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 no-scrollbar xsmall:-mx-6 xsmall:scroll-px-6 xsmall:px-6">
        {items.map((p) => (
          <li key={p.id} className="flex w-[calc((100vw-44px)/2.2)] max-w-[220px] shrink-0 snap-start">
            <LocalizedClientLink href={`/products/${p.handle}`} className="flex w-full flex-col transition-transform active:scale-[0.98]">
              <span className="relative block aspect-square overflow-hidden rounded-2xl bg-blk-photo">
                {p.thumbnail && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.thumbnail} alt="" loading="lazy" className="h-full w-full object-contain p-3 mix-blend-multiply" />
                )}
              </span>
              <span className="mt-2 min-h-[2.7em] text-[14px] leading-snug line-clamp-2">{p.title}</span>
              <span className="mt-auto block min-h-[22px] pt-0.5 text-[16px] font-bold tabular-nums">{p.price ?? ""}</span>
            </LocalizedClientLink>
          </li>
        ))}
      </ul>
    </section>
    <section className="content-container hidden py-12 small:block">
      <div className="flex items-end justify-between gap-4">
        <h2 className="kc-shout text-[36px] small:text-[48px] leading-none">{t("Recently viewed", "সম্প্রতি দেখেছেন")}</h2>
        <button
          onClick={clear}
          className="text-[14px] font-bold text-blk-ink/70 underline underline-offset-4 hover:text-blk-ink"
        >
          {t("Clear", "মুছুন")}
        </button>
      </div>
      <ul className="mt-5 flex items-stretch gap-3 overflow-x-auto pb-2 [scrollbar-width:thin]">
        {items.map((p, i) => (
          <li key={p.id} className="flex shrink-0 motion-safe:animate-kc-fade-up" style={{ animationDelay: `${i * 60}ms` }}>
            <LocalizedClientLink href={`/products/${p.handle}`} className="group flex h-[96px] w-[260px] items-center gap-3 rounded-3xl border-2 border-blk-ink bg-white p-2.5 pr-4 transition-all duration-300 hover:-translate-y-1 hover:shadow-[4px_4px_0_rgb(var(--kc-shadow))]">
              {p.thumbnail && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={p.thumbnail} alt="" className="h-16 w-16 shrink-0 rounded-2xl bg-kc-mint object-contain p-1.5 transition-transform duration-300 group-hover:-rotate-3" />
              )}
              <span className="flex h-full min-w-0 flex-col justify-center">
                <span className="min-h-[2.6em] text-[14px] font-semibold leading-snug line-clamp-2">{p.title}</span>
                <span className="block min-h-[22px] text-[16px] font-black">{p.price ?? ""}</span>
              </span>
            </LocalizedClientLink>
          </li>
        ))}
      </ul>
    </section>
    </>
  )
}
