"use client"

import { useT } from "@lib/i18n/client"
import { HttpTypes } from "@medusajs/types"
import PhotoMark from "@modules/common/components/photo-mark"
import Image from "next/image"
import { useCallback, useEffect, useRef, useState } from "react"
import type { ParsedVideo } from "./video"

type Item = { type: "image"; url: string; id: string } | { type: "video"; video: ParsedVideo; id: string }

/**
 * Product photos + videos. Swipe on phones, thumbnails + hover-zoom on desktop.
 * Videos only load their player when tapped (keeps the page fast).
 */
export default function MediaGallery({
  images,
  videos = [],
  tint = "rgb(var(--kc-photo))",
  badge,
  mark = false,
  title,
}: {
  images: HttpTypes.StoreProductImage[]
  videos?: ParsedVideo[]
  tint?: string
  badge?: string | null
  /** draw the KeenCares logo in the photo's corner (`PhotoMark`; not over a video) */
  mark?: boolean
  title: string
}) {
  const t = useT()
  const items: Item[] = [
    ...images.filter((i) => i.url).map((i) => ({ type: "image" as const, url: i.url!, id: i.id })),
    ...videos.map((v, n) => ({ type: "video" as const, video: v, id: `v${n}` })),
  ]
  const [active, setActive] = useState(0)
  const [playing, setPlaying] = useState<string | null>(null)
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null)
  const track = useRef<HTMLDivElement>(null)

  const go = useCallback((i: number) => {
    const el = track.current
    if (!el) return
    const n = (i + items.length) % items.length
    el.scrollTo({ left: n * el.clientWidth, behavior: "smooth" })
  }, [items.length])

  // keep "active" in sync with swipes
  useEffect(() => {
    const el = track.current
    if (!el) return
    const onScroll = () => {
      const i = Math.round(el.scrollLeft / el.clientWidth)
      setActive((prev) => (prev === i ? prev : i))
    }
    el.addEventListener("scroll", onScroll, { passive: true })
    return () => el.removeEventListener("scroll", onScroll)
  }, [])
  useEffect(() => setPlaying(null), [active])

  if (!items.length) {
    return <div className="aspect-square w-full small:rounded-[32px] small:border-2 small:border-blk-ink" style={{ background: tint }} />
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="group/stage relative">
        <div
          ref={track}
          className="flex aspect-square w-full max-small:max-h-[min(100vw,60dvh)] snap-x snap-mandatory overflow-x-auto overflow-y-hidden overscroll-x-contain [scrollbar-width:none] small:rounded-[32px] [&::-webkit-scrollbar]:hidden"
          style={{ background: tint }}
          data-product-photo
          role="region"
          tabIndex={0}
          aria-roledescription="carousel"
          aria-label={t(`${title} photos and videos`, `${title}-এর ছবি ও ভিডিও`)}
        >
          {items.map((it, i) => (
            <div key={it.id} className="relative h-full w-full shrink-0 snap-center overflow-hidden" aria-roledescription="slide" aria-label={t(`${i + 1} of ${items.length}`, `${items.length}টির মধ্যে ${i + 1}`)}>
              {it.type === "image" ? (
                <div
                  className="relative h-full w-full small:cursor-zoom-in"
                  onPointerMove={(e) => {
                    if (e.pointerType !== "mouse") return
                    const r = e.currentTarget.getBoundingClientRect()
                    setZoom({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 })
                  }}
                  onPointerLeave={() => setZoom(null)}
                >
                  <Image
                    src={it.url}
                    alt={i === 0 ? title : t(`${title} - photo ${i + 1}`, `${title} - ছবি ${i + 1}`)}
                    fill
                    loading={i === 0 ? "eager" : undefined}
                    fetchPriority={i === 0 ? "high" : undefined}
                    sizes="(max-width: 640px) 360px, (max-width: 1024px) 100vw, 640px"
                    className="object-contain px-5 pb-8 pt-[calc(env(safe-area-inset-top)+56px)] small:p-8 mix-blend-multiply transition-transform duration-200 ease-out"
                    style={zoom && i === active ? { transform: "scale(2.2)", transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined}
                  />
                </div>
              ) : playing === it.id ? (
                it.video.kind === "file" ? (
                  <video src={it.video.embed} controls autoPlay playsInline className="h-full w-full bg-black object-contain" />
                ) : (
                  <iframe src={it.video.embed} title={it.video.title || t("Product video", "পণ্যের ভিডিও")} allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen className="h-full w-full bg-black" />
                )
              ) : (
                <button onClick={() => setPlaying(it.id)} className="group/play absolute inset-0 flex items-center justify-center bg-blk-ink" aria-label={t(`Play video: ${it.video.title || "product video"}`, `ভিডিও চালান: ${it.video.title || "পণ্যের ভিডিও"}`)}>
                  {it.video.thumb && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={it.video.thumb} alt="" className="absolute inset-0 h-full w-full object-cover opacity-80 transition-transform duration-700 group-hover/play:scale-105" />
                  )}
                  <span className="relative flex h-20 w-20 items-center justify-center rounded-full border-2 border-blk-ink bg-blk-lime shadow-[4px_4px_0_rgb(var(--kc-shadow))] transition-transform duration-300 group-hover/play:scale-110 motion-safe:animate-[kc-pulse-ring_2s_ease-out_infinite]">
                    <svg width="30" height="30" viewBox="0 0 24 24" aria-hidden><path d="M8 5v14l11-7z" fill="#0E281A" /></svg>
                  </span>
                  {it.video.title && (
                    <span className="absolute inset-x-4 bottom-4 rounded-2xl bg-white/95 px-4 py-2 text-left text-[16px] font-bold text-blk-ink">{it.video.title}</span>
                  )}
                </button>
              )}
            </div>
          ))}
        </div>

        {mark && items[active]?.type === "image" && <PhotoMark size="stage" className="max-small:bottom-9" />}
        {badge && (
          <span className="pointer-events-none absolute left-4 top-[calc(env(safe-area-inset-top)+64px)] rounded-full bg-blk-lime px-2.5 py-1 text-[14px] font-extrabold text-blk-ink small:top-4 small:-rotate-6 small:border-2 small:border-blk-ink small:px-3 small:text-[16px] small:font-black small:motion-safe:animate-kc-wiggle">
            {badge}
          </span>
        )}
        {items.length > 1 && (
          <>
            <span className="pointer-events-none absolute bottom-4 right-4 hidden rounded-full bg-white px-3 py-1 text-[13px] font-semibold text-blk-ink small:block">
              {active + 1} / {items.length}
            </span>
            {(["prev", "next"] as const).map((d) => (
              <button
                key={d}
                onClick={() => go(active + (d === "next" ? 1 : -1))}
                aria-label={d === "next" ? t("Next photo", "পরের ছবি") : t("Previous photo", "আগের ছবি")}
                className={`absolute top-1/2 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border-2 border-blk-ink bg-white text-blk-ink opacity-0 shadow-[3px_3px_0_rgb(var(--kc-shadow))] transition-all duration-300 hover:scale-110 group-hover/stage:opacity-100 small:flex ${d === "next" ? "right-4" : "left-4"}`}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden className={d === "prev" ? "rotate-180" : ""}><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>
              </button>
            ))}
            {/* dots (phones) */}
            <div className="pointer-events-none absolute inset-x-0 bottom-9 flex items-center justify-center gap-1.5 small:hidden" aria-hidden>
              {items.map((it, i) => (
                <span key={it.id} className={`h-[7px] rounded-full transition-all duration-300 ${i === active ? "w-[18px] bg-[#0E281A]/80" : "w-[7px] bg-[#0E281A]/25"}`} />
              ))}
            </div>
          </>
        )}
      </div>

      {items.length > 1 && (
        <ul className="hidden grid-cols-5 gap-2.5 small:grid">
          {items.map((it, i) => (
            <li key={it.id}>
              <button
                onClick={() => go(i)}
                aria-label={it.type === "video" ? t(`Show video ${it.video.title || ""}`, `ভিডিও দেখুন ${it.video.title || ""}`) : t(`Show photo ${i + 1}`, `ছবি ${i + 1} দেখুন`)}
                aria-current={i === active}
                className={`relative aspect-square w-full overflow-hidden rounded-2xl border-2 transition-colors ${i === active ? "border-blk-ink" : "border-transparent hover:border-blk-ink/40"}`}
                style={{ background: tint }}
                data-product-photo
              >
                {it.type === "image" ? (
                  <Image src={it.url} alt="" fill sizes="80px" className="object-contain p-2 mix-blend-multiply" />
                ) : (
                  <span className="absolute inset-0 flex items-center justify-center bg-blk-ink">
                    {it.video.thumb && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={it.video.thumb} alt="" className="absolute inset-0 h-full w-full object-cover opacity-70" />
                    )}
                    <span className="relative flex h-8 w-8 items-center justify-center rounded-full bg-blk-lime">
                      <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden><path d="M8 5v14l11-7z" fill="#0E281A" /></svg>
                    </span>
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
