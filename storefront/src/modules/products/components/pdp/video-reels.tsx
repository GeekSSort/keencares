"use client"

import { Fragment, useEffect, useRef, useState } from "react"
import { useFocusTrap } from "@lib/hooks/use-focus-trap"
import { useT } from "@lib/i18n/client"
import type { ParsedVideo } from "./video"
import { Icon } from "@modules/common/icons/kc-icons"

/**
 * "Watch before you buy": vertical reel cards, tap to play in a full-screen sheet.
 * `extras` are other cards blended into the same row, one before each video (the home page puts written reviews there).
 * `autoplay` moves the row on by one card every few seconds and starts over at the end; it waits while the visitor
 * hovers, touches or tabs into the row or has a video open, and is off when they prefer reduced motion.
 */
export default function VideoReels({ videos, poster, extras = [], autoplay = false }: { videos: ParsedVideo[]; poster?: string | null; extras?: React.ReactNode[]; autoplay?: boolean }) {
  const t = useT()
  const [open, setOpen] = useState<number | null>(null)
  const track = useRef<HTMLUListElement>(null)
  const trap = useRef<HTMLDivElement>(null)
  useFocusTrap(trap, open !== null)
  const held = useRef(false)
  useEffect(() => {
    if (!autoplay || open !== null || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const id = setInterval(() => {
      const el = track.current
      if (!el || held.current) return
      const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 8
      // the next card that is not yet fully in view from the left edge
      const next = [...el.children].find((c) => (c as HTMLElement).offsetLeft - el.offsetLeft > el.scrollLeft + 8) as HTMLElement | undefined
      el.scrollTo({ left: atEnd || !next ? 0 : next.offsetLeft - el.offsetLeft, behavior: "smooth" })
    }, 3500)
    return () => clearInterval(id)
  }, [autoplay, open])
  useEffect(() => {
    if (open === null) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null)
      if (e.key === "ArrowRight") setOpen((i) => (i === null ? i : (i + 1) % videos.length))
      if (e.key === "ArrowLeft") setOpen((i) => (i === null ? i : (i - 1 + videos.length) % videos.length))
    }
    document.addEventListener("keydown", onKey)
    document.body.style.overflow = "hidden"
    return () => {
      document.removeEventListener("keydown", onKey)
      document.body.style.overflow = ""
    }
  }, [open, videos.length])
  if (!videos.length && !extras.length) return null
  const colours = ["bg-blk-green", "kc-light bg-blk-ink"]
  const v = open !== null ? videos[open] : null

  return (
    <>
      <div
        className="relative"
        onPointerEnter={(e) => e.pointerType === "mouse" && (held.current = true)}
        onPointerLeave={(e) => e.pointerType === "mouse" && (held.current = false)}
        onTouchStart={() => (held.current = true)}
        onFocusCapture={() => (held.current = true)}
        onBlurCapture={() => (held.current = false)}
      >
        <ul ref={track} className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] xsmall:-mx-6 xsmall:px-6 small:mx-0 small:scroll-px-0 small:gap-4 small:px-0 small:pb-4 [&::-webkit-scrollbar]:hidden">
          {Array.from({ length: Math.max(videos.length, extras.length) }, (_, i) => i).map((i) => {
            const vid = videos[i]
            return (
            <Fragment key={i}>
            {extras[i] != null && <li className="flex shrink-0 snap-start">{extras[i]}</li>}
            {vid && (
            <li className="snap-start shrink-0">
              <button
                onClick={() => setOpen(i)}
                className={`group relative block aspect-[9/16] ${extras.length ? "w-[190px]" : "w-[150px]"} small:w-[230px] overflow-hidden rounded-[18px] small:rounded-[28px] border-2 border-blk-ink ${colours[i % colours.length]} text-left shadow-[5px_5px_0_rgb(var(--kc-shadow))] transition-all duration-500 hover:-translate-y-1.5 hover:-rotate-1 motion-safe:animate-kc-fade-up`}
                style={{ animationDelay: `${i * 90}ms` }}
              >
                {/* named by its visible title and badge, after a hidden "Play video:", so voice control can say what it sees */}
                <span className="sr-only">{t("Play video:", "ভিডিও চালান:")} </span>
                {vid.thumb ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={vid.thumb} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-110" onError={(e) => ((e.currentTarget.style.display = "none"))} />
                ) : poster ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={poster} alt="" loading="lazy" className="absolute inset-x-6 top-10 h-1/2 w-[calc(100%-3rem)] object-contain opacity-90 transition-transform duration-700 group-hover:scale-110" />
                ) : null}
                <span className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" />
                <span className="absolute left-1/2 top-1/2 flex h-12 w-12 small:h-16 small:w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-blk-ink bg-blk-lime transition-transform duration-300 group-hover:scale-110">
                  <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden><path d="M8 5v14l11-7z" fill="#10201A" /></svg>
                </span>
                <span className="absolute inset-x-3 bottom-3 text-[14px] font-bold leading-snug text-white small:inset-x-4 small:bottom-4 small:text-[16px] small:font-black">{vid.title || t("Watch", "দেখুন")}</span>{" "}
                <span className="absolute left-4 top-4 rounded-full bg-white/90 px-2.5 py-0.5 text-[12px] font-black uppercase tracking-wide text-blk-ink">
                  {vid.kind === "youtube" ? (vid.vertical ? "Short" : "YouTube") : vid.kind === "facebook" ? "Facebook" : t("Video", "ভিডিও")}
                </span>
              </button>
            </li>
            )}
            </Fragment>
            )
          })}
        </ul>
      </div>

      {v && (
        <div ref={trap} tabIndex={-1} role="dialog" aria-modal="true" aria-label={v.title || t("Video", "ভিডিও")} className="fixed inset-0 z-[80] flex items-center justify-center bg-[#0A110D]/90 p-4 backdrop-blur-sm motion-safe:animate-[kc-fade-up_.3s_ease-out]" onClick={() => setOpen(null)}>
          <div className={`relative w-full ${v.vertical ? "max-w-[400px] aspect-[9/16]" : "max-w-[960px] aspect-video"} overflow-hidden rounded-[28px] border-2 border-white bg-black motion-safe:animate-kc-pop`} onClick={(e) => e.stopPropagation()}>
            {v.kind === "file" ? (
              <video src={v.embed} controls autoPlay playsInline className="h-full w-full object-contain" />
            ) : (
              <iframe key={v.embed} src={v.embed} title={v.title || t("Video", "ভিডিও")} allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen className="h-full w-full" />
            )}
          </div>
          <button onClick={() => setOpen(null)} className="absolute right-4 top-4 flex h-12 w-12 items-center justify-center rounded-full border-2 border-blk-ink bg-white text-[24px] font-black" aria-label={t("Close video", "ভিডিও বন্ধ করুন")}><Icon name="x" size={22} /></button>
          {videos.length > 1 && (
            <>
              <button onClick={(e) => { e.stopPropagation(); setOpen((open! - 1 + videos.length) % videos.length) }} className="absolute left-3 top-1/2 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white text-[20px] font-black" aria-label={t("Previous video", "আগের ভিডিও")}>‹</button>
              <button onClick={(e) => { e.stopPropagation(); setOpen((open! + 1) % videos.length) }} className="absolute right-3 top-1/2 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white text-[20px] font-black" aria-label={t("Next video", "পরের ভিডিও")}>›</button>
            </>
          )}
        </div>
      )}
    </>
  )
}
