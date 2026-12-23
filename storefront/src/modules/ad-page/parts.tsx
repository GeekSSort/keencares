"use client"

import { countAdVisit } from "@lib/data/ad-pages"
import type { videoEmbed } from "@lib/util/ad-page"
import { Icon } from "@modules/common/icons/kc-icons"
import { CURRENCY, type Item } from "@lib/tracking/events"
import { track } from "@lib/tracking/track"
import { useEffect, useState } from "react"

/** Counts the visit once per browser session and tells Facebook / Google the product was viewed. Draws nothing. */
export function AdTracker({ handle, item, value }: { handle: string; item: Item | null; value: number }) {
  useEffect(() => {
    // a tick later and called off on unmount, so React's development double run sends it once
    const t = setTimeout(() => {
      let first = true
      try { const k = `kc-lp-${handle}`; first = !sessionStorage.getItem(k); sessionStorage.setItem(k, "1") } catch { /* private mode: count it */ }
      if (first) countAdVisit(handle)
      if (item) track("view_item", { ecommerce: { currency: CURRENCY, value, items: [{ ...item, item_list_id: "ad_page", item_list_name: `Ad page ${handle}` }] } })
    }, 0)
    return () => clearTimeout(t)
  }, [handle, item?.item_id, value]) // eslint-disable-line react-hooks/exhaustive-deps
  return null
}

/**
 * Phones: a bar at the bottom with the price and Order now, until the order form is on screen (or the order is placed). It jumps to the form.
 */
export function StickyOrderBar({ price, label }: { price: string; label: string }) {
  const [show, setShow] = useState(false)
  useEffect(() => {
    const form = document.getElementById("order")
    if (!form) return
    let below = true
    const onScroll = () => setShow(window.scrollY > 300 && below)
    const io = new IntersectionObserver(([e]) => { below = !e.isIntersecting && e.boundingClientRect.top > 0; onScroll() })
    io.observe(form)
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => { io.disconnect(); window.removeEventListener("scroll", onScroll) }
  }, [])
  return (
    <div className={`fixed inset-x-0 bottom-0 z-40 border-t border-[#0E281A]/10 bg-white/95 px-4 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3 backdrop-blur transition-transform duration-300 small:hidden ${show ? "translate-y-0" : "translate-y-full"}`} aria-hidden={!show} data-testid="ad-sticky-bar">
      <div className="flex items-center gap-3">
        <span className="text-[22px] font-bold text-[#00873F]">{price}</span>
        <a href="#order" tabIndex={show ? 0 : -1} className="flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-[#00873F] text-[17px] font-bold text-white"><Icon name="bag" size={18} />{label}</a>
      </div>
    </div>
  )
}

/** The video: a picture with a play button until pressed, so nothing from YouTube or Facebook loads before the shopper asks for it. */
export function VideoPlayer({ video, title }: { video: NonNullable<ReturnType<typeof videoEmbed>>; title: string }) {
  const [on, setOn] = useState(false)
  return (
    <section aria-label={title} className="overflow-hidden rounded-[22px] bg-[#0E281A]">
      <div className="relative aspect-video">
        {on ? (
          <iframe src={video.src} title={title} className="absolute inset-0 h-full w-full" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
        ) : (
          <button type="button" onClick={() => setOn(true)} className="group absolute inset-0 flex items-center justify-center" aria-label={title}>
            {video.kind === "youtube" && <img src={video.poster} alt="" className="absolute inset-0 h-full w-full object-cover opacity-80" loading="lazy" />}
            <span className="relative flex h-20 w-20 items-center justify-center rounded-full bg-[#E0FA58] text-[#0E281A] shadow-lg transition-transform group-hover:scale-105"><Icon name="play" size={34} /></span>
            <span className="absolute bottom-4 left-4 rounded-full bg-black/60 px-3 py-1 text-[14px] font-semibold text-white">{title}</span>
          </button>
        )}
      </div>
    </section>
  )
}
