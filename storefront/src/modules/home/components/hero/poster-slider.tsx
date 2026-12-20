"use client"

import { useT } from "@lib/i18n/client"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { useCallback, useEffect, useRef, useState } from "react"
import type { PosterSlide } from "./types"
import { track } from "@lib/tracking/track"

const DURATION = 6500

/**
 * The home hero when the owner has put their own pictures in the whole big slider (Admin > Banners > Big slider): finished pictures fill the
 * slider edge to edge and take turns, and nothing is drawn on top, so the words and the button are in the picture. A tap anywhere on a
 * picture goes to its link. One component for phones and computers: a computer shows the 1600 x 600 picture, a phone the separate 800 x 400
 * picture when every slide has one (else the wide picture, smaller). The server prepares the picture addresses (`srcSet`) because the
 * resizing settings are server-only; the first picture loads with high priority, as it is what the page paints first.
 */
export default function PosterSlider({ slides }: { slides: PosterSlide[] }) {
  const t = useT()
  const [i, setI] = useState(0)
  const [paused, setPaused] = useState(false)
  const [stopped, setStopped] = useState(false)
  const [reduced, setReduced] = useState(false)
  const swipe = useRef<{ x: number; y: number } | null>(null)
  const total = slides.length
  // phones use the phone pictures only when every slide has one, so the slider keeps one height
  const phoneOwn = slides.every((s) => s.phoneSrc)

  useEffect(
    () =>
      setReduced(window.matchMedia("(prefers-reduced-motion: reduce)").matches),
    []
  )
  const go = useCallback(
    (d: 1 | -1) => setI((n) => (n + d + total) % total),
    [total]
  )
  useEffect(() => {
    if (paused || stopped || reduced || total < 2) return
    const id = setTimeout(() => go(1), DURATION)
    return () => clearTimeout(id)
  }, [i, paused, stopped, reduced, go, total])
  const at = Math.min(i, Math.max(0, total - 1))
  // analytics: a slide is a promotion; seen when it is the one showing (the others sit under it, invisible), once per slide per page
  const promo = (s: PosterSlide, n: number) => ({ promotion_id: s.id, promotion_name: s.title, creative_name: s.src.split("/").pop()?.split("?")[0] || "", creative_slot: `hero_${n + 1}` })
  const seenSlides = useRef(new Set<string>())
  useEffect(() => {
    const s = slides[at]
    if (!s || seenSlides.current.has(s.id)) return
    seenSlides.current.add(s.id)
    track("view_promotion", { ecommerce: promo(s, at) })
  }, [at]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!total) return null
  const dots = (cls: string) => (
    <div className={cls}>
      <div
        role="tablist"
        aria-label={t("Choose a slide", "স্লাইড বেছে নিন")}
        className="flex items-center gap-1 rounded-full bg-white/75 px-2 backdrop-blur-sm"
      >
        {slides.map((s, n) => (
          <button
            key={s.id}
            role="tab"
            aria-selected={n === at}
            aria-label={`${n + 1}`}
            onClick={() => setI(n)}
            className="group flex h-6 w-6 items-center justify-center small:h-8 small:w-8"
          >
            <span
              className={`block h-2 rounded-full transition-all duration-300 ${n === at ? "w-5 bg-blk-deep" : "w-2 bg-blk-deep/35"}`}
            />
          </button>
        ))}
      </div>
    </div>
  )

  return (
    <div>
      <div
        aria-roledescription="carousel"
        aria-label={t("Featured", "বাছাই করা")}
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") go(1)
          if (e.key === "ArrowLeft") go(-1)
        }}
        onPointerEnter={(e) => e.pointerType === "mouse" && setPaused(true)}
        onPointerLeave={() => setPaused(false)}
        onFocusCapture={() => setPaused(true)}
        onBlurCapture={() => setPaused(false)}
        onTouchStart={(e) => {
          setPaused(true)
          swipe.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }
        }}
        onTouchEnd={(e) => {
          const s = swipe.current
          swipe.current = null
          if (!s) return
          const dx = e.changedTouches[0].clientX - s.x
          const dy = e.changedTouches[0].clientY - s.y
          if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4)
            go(dx < 0 ? 1 : -1)
        }}
        className={`group/poster kc-light relative isolate overflow-hidden rounded-[22px] bg-blk-sage outline-none focus-visible:ring-4 focus-visible:ring-blk-green small:rounded-[36px] small:aspect-[8/3] ${phoneOwn ? "aspect-[2/1]" : "aspect-[8/3]"}`}
      >
        {slides.map((s, n) => {
          const on = n === at
          const picture = (
            <picture>
              {s.phoneSrc && (
                <source
                  media="(max-width: 1023px)"
                  srcSet={s.phoneSrcSet || s.phoneSrc}
                  sizes="100vw"
                />
              )}
              {/* eslint-disable-next-line @next/next/no-img-element -- the props come from getImageProps on the server, so the picture is resized by /_next/image */}
              <img
                src={s.src}
                srcSet={s.srcSet}
                sizes="(min-width: 1024px) 1392px, 100vw"
                alt={s.title}
                draggable={false}
                {...(n === 0
                  ? {
                      fetchPriority: "high" as const,
                      loading: "eager" as const,
                    }
                  : { loading: "lazy" as const })}
                className="h-full w-full select-none object-cover"
              />
            </picture>
          )
          const link = s.link?.trim()
          return (
            <div
              key={s.id}
              role="group"
              aria-roledescription="slide"
              aria-label={`${n + 1} / ${total}`}
              aria-hidden={!on}
              // an hidden slide must not be reachable by Tab
              inert={!on}
              onClick={(e) => { if ((e.target as Element).closest("a")) track("select_promotion", { ecommerce: promo(s, n) }) }}
              className={`absolute inset-0 transition-opacity duration-700 ease-out motion-reduce:transition-none ${on ? "opacity-100" : "pointer-events-none opacity-0"}`}
            >
              {link ? (
                /^https?:\/\//i.test(link) ? (
                  <a
                    href={link}
                    target="_blank"
                    rel="noreferrer"
                    className="block h-full w-full"
                  >
                    {picture}
                  </a>
                ) : (
                  <LocalizedClientLink
                    href={link}
                    className="block h-full w-full"
                  >
                    {picture}
                  </LocalizedClientLink>
                )
              ) : (
                picture
              )}
            </div>
          )
        })}

        {total > 1 && (
          <>
            {dots(
              "absolute inset-x-0 bottom-4 z-10 flex items-center justify-center max-small:hidden"
            )}
            <div className="absolute inset-y-0 left-3 z-10 flex items-center max-small:hidden">
              <button
                type="button"
                onClick={() => go(-1)}
                aria-label={t("Previous slide", "আগের স্লাইড")}
                className="flex h-11 w-11 items-center justify-center rounded-full bg-white/80 text-blk-deep opacity-0 transition-opacity hover:bg-white focus-visible:opacity-100 group-hover/poster:opacity-100"
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  aria-hidden
                  className="rotate-180"
                >
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </button>
            </div>
            <div className="absolute inset-y-0 right-3 z-10 flex items-center max-small:hidden">
              <button
                type="button"
                onClick={() => go(1)}
                aria-label={t("Next slide", "পরের স্লাইড")}
                className="flex h-11 w-11 items-center justify-center rounded-full bg-white/80 text-blk-deep opacity-0 transition-opacity hover:bg-white focus-visible:opacity-100 group-hover/poster:opacity-100"
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  aria-hidden
                >
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </button>
            </div>
            {!reduced && (
              <button
                type="button"
                onClick={() => setStopped((v) => !v)}
                aria-pressed={stopped}
                aria-label={
                  stopped
                    ? t("Play slides", "স্লাইড চালু করুন")
                    : t("Pause slides", "স্লাইড থামান")
                }
                className="absolute bottom-3 right-4 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-white/80 text-blk-deep transition-colors hover:bg-white max-small:hidden"
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden
                >
                  {stopped ? (
                    <path d="M7 4.5v15l12-7.5z" />
                  ) : (
                    <path d="M6 4h4v16H6zM14 4h4v16h-4z" />
                  )}
                </svg>
              </button>
            )}
          </>
        )}
      </div>
      {total > 1 && dots("mt-2 flex justify-center small:hidden")}
    </div>
  )
}
