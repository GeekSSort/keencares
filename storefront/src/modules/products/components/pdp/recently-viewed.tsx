"use client"

import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { useEffect, useState } from "react"

type Seen = { id: string; handle: string; title: string; thumbnail?: string | null; price?: string }
const KEY = "kc_recent"

/** Remembers what this shopper looked at (on their device only) and shows it as a row. */
export default function RecentlyViewed({ current }: { current: Seen }) {
  const [items, setItems] = useState<Seen[]>([])
  useEffect(() => {
    let list: Seen[] = []
    try { list = JSON.parse(localStorage.getItem(KEY) || "[]") } catch {}
    setItems(list.filter((p) => p.id !== current.id).slice(0, 10))
    const next = [current, ...list.filter((p) => p.id !== current.id)].slice(0, 16)
    try { localStorage.setItem(KEY, JSON.stringify(next)) } catch {}
  }, [current.id])
  if (!items.length) return null
  return (
    <section className="content-container py-12">
      <div className="flex items-end justify-between gap-4">
        <h2 className="kc-shout text-[34px] small:text-[48px] leading-none">Recently viewed</h2>
        <button
          onClick={() => { try { localStorage.setItem(KEY, JSON.stringify([current])) } catch {}; setItems([]) }}
          className="text-[14px] font-bold text-blk-ink/60 underline underline-offset-4 hover:text-blk-ink"
        >
          Clear
        </button>
      </div>
      <ul className="mt-5 flex gap-3 overflow-x-auto pb-2 [scrollbar-width:thin]">
        {items.map((p, i) => (
          <li key={p.id} className="shrink-0 motion-safe:animate-kc-fade-up" style={{ animationDelay: `${i * 60}ms` }}>
            <LocalizedClientLink href={`/products/${p.handle}`} className="group flex w-[260px] items-center gap-3 rounded-3xl border-2 border-blk-ink bg-white p-2.5 pr-4 transition-all duration-300 hover:-translate-y-1 hover:shadow-[4px_4px_0_rgb(var(--kc-shadow))]">
              {p.thumbnail && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={p.thumbnail} alt="" className="h-16 w-16 shrink-0 rounded-2xl bg-kc-mint object-contain p-1.5 transition-transform duration-300 group-hover:-rotate-3" />
              )}
              <span className="min-w-0">
                <span className="block text-[14px] font-semibold leading-snug line-clamp-2">{p.title}</span>
                {p.price && <span className="text-[15px] font-black">{p.price}</span>}
              </span>
            </LocalizedClientLink>
          </li>
        ))}
      </ul>
    </section>
  )
}
