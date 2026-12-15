"use client"

import { bnDigits } from "@lib/util/ad-page"
import { Icon } from "@modules/common/icons/kc-icons"
import PhotoMark from "@modules/common/components/photo-mark"
import Image from "next/image"
import { useRef, useState } from "react"

/**
 * The ad page's photos: one at a time, swiped sideways on a phone. When there is more than one, the photo carries a "1/3" counter, dots
 * under it say which one is showing (and go to a photo when tapped), and a computer gets left and right arrows on the photo, because
 * a mouse cannot swipe and the scrollbar is hidden.
 *
 * It replaced a line under the photos, "আরও ছবি দেখতে সরান (2)": "সরান" reads as "remove" more than "swipe", the number was in English
 * digits on a Bangla page, and on a computer there was no way at all to reach the second photo. `optimise` is decided on the server
 * (`canOptimise` reads a server setting), like the home banner's pictures.
 */
export default function AdPhotos({ photos, title, lang, mark = false }: { photos: { src: string; optimise: boolean }[]; title: string; lang: "en" | "bn"; mark?: boolean }) {
  const row = useRef<HTMLDivElement>(null)
  const [at, setAt] = useState(0)
  const t = (en: string, bn: string) => (lang === "bn" ? bn : en)
  const num = (n: number) => (lang === "bn" ? bnDigits(String(n)) : String(n))
  const many = photos.length > 1

  // the photo nearest the row's left edge is the one showing
  const onScroll = () => {
    const el = row.current
    if (!el) return
    const slides = Array.from(el.children) as HTMLElement[]
    let best = 0
    slides.forEach((s, i) => {
      if (Math.abs(s.offsetLeft - el.scrollLeft) < Math.abs(slides[best].offsetLeft - el.scrollLeft)) best = i
    })
    if (best !== at) setAt(best)
  }
  const go = (i: number) => {
    const el = row.current
    const slide = el?.children[Math.max(0, Math.min(photos.length - 1, i))] as HTMLElement | undefined
    if (!el || !slide) return
    const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches
    el.scrollTo({ left: slide.offsetLeft, behavior: smooth ? "smooth" : "auto" })
  }

  return (
    <div>
      <div className="relative">
        <div
          ref={row}
          onScroll={many ? onScroll : undefined}
          className="flex snap-x snap-mandatory gap-3 overflow-x-auto rounded-[24px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          aria-label={t("Photos", "ছবি")}
        >
          {photos.map((p, i) => (
            <div key={p.src} className="relative aspect-square w-full shrink-0 snap-center overflow-hidden rounded-[24px] bg-[#DCEFF8]" aria-hidden={many && i !== at ? true : undefined}>
              <Image src={p.src} alt={i === 0 ? title : t(`${title}, photo ${i + 1}`, `${title}, ছবি ${num(i + 1)}`)} fill sizes="(min-width: 1024px) 500px, 100vw" className="object-contain p-[4%]" priority={i === 0} unoptimized={!p.optimise} />
            </div>
          ))}
        </div>
        {mark && <PhotoMark size="stage" />}
        {many && (
          <>
            <span className="pointer-events-none absolute right-3 top-3 rounded-full bg-[#0E281A]/70 px-2.5 py-1 text-[13px] font-semibold text-white" data-testid="ad-photo-count">
              {num(at + 1)}/{num(photos.length)}
            </span>
            {/* a mouse cannot swipe: arrows from 1024px, where the phone's swipe is not the way in */}
            {at > 0 && (
              <button type="button" onClick={() => go(at - 1)} aria-label={t("Previous photo", "আগের ছবি")} className="absolute left-3 top-1/2 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 shadow-[0_2px_10px_rgb(14_40_26/0.18)] small:flex">
                <Icon name="back" size={20} />
              </button>
            )}
            {at < photos.length - 1 && (
              <button type="button" onClick={() => go(at + 1)} aria-label={t("Next photo", "পরের ছবি")} className="absolute right-3 top-1/2 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 shadow-[0_2px_10px_rgb(14_40_26/0.18)] small:flex">
                <Icon name="forward" size={20} />
              </button>
            )}
          </>
        )}
      </div>
      {many && (
        <div className="flex justify-center" data-testid="ad-photo-dots">
          {photos.map((p, i) => (
            // each dot sits in a 44 x 44 tap area (the shop's smallest tap target)
            <button key={p.src} type="button" onClick={() => go(i)} aria-label={t(`Photo ${i + 1} of ${photos.length}`, `ছবি ${num(i + 1)} / ${num(photos.length)}`)} aria-current={i === at ? "true" : undefined} className="flex h-11 w-11 items-center justify-center">
              <span className={`block h-2 rounded-full transition-all duration-200 ${i === at ? "w-5 bg-[#00873F]" : "w-2 bg-[#0E281A]/25"}`} />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
