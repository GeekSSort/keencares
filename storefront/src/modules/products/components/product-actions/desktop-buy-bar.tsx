"use client"

import { useT } from "@lib/i18n/client"
import { pillClass } from "@modules/common/components/pill"
import { Icon } from "@modules/common/icons/kc-icons"
import Image from "next/image"
import { useEffect, useState } from "react"

/**
 * Computers only (phones have `MobileBuyBar`). A slim bar at the bottom of the window with the photo, name, price and the two buy buttons,
 * shown once the page's own Add to bag button has scrolled out of sight above the window, so a shopper reading the details or the reviews
 * never has to scroll back up to buy. It never shows above the fold (a button that is still below the window does not count as "scrolled past").
 */
export default function DesktopBuyBar({
  watch,
  image,
  title,
  price,
  was,
  busy,
  added,
  onAdd,
  onBuy,
}: {
  /** the element to watch: the page's own Add to bag button */
  watch: () => Element | null
  image?: string | null
  title: string
  price?: string
  was?: string | null
  busy: "cart" | "buy" | null
  added: boolean
  onAdd: () => void
  onBuy: () => void
}) {
  const t = useT()
  const [show, setShow] = useState(false)

  useEffect(() => {
    const el = watch()
    if (!el || typeof IntersectionObserver === "undefined") return
    const io = new IntersectionObserver(([e]) => setShow(!e.isIntersecting && e.boundingClientRect.top < 0))
    io.observe(el)
    return () => io.disconnect()
    // the button exists for the life of the component; `watch` only reads the DOM
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (!show) return null
  return (
    <div
      className="fixed inset-x-0 bottom-0 z-40 hidden border-t border-blk-ink/10 bg-white/90 py-3 backdrop-blur-xl backdrop-saturate-150 motion-safe:animate-[kc-sheet-up_.35s_cubic-bezier(0.16,1,0.3,1)_both] small:block"
      data-testid="desktop-buy-bar"
    >
      <div className="content-container flex items-center gap-4">
        {image && <Image src={image} alt="" width={48} height={48} sizes="48px" className="h-12 w-12 shrink-0 rounded-xl bg-blk-paper object-contain" />}
        <p className="min-w-0 flex-1 truncate text-[16px] font-bold">{title}</p>
        <div className="shrink-0 text-right">
          {price && <p className="text-[20px] font-extrabold leading-tight tabular-nums">{price}</p>}
          {was && <p className="text-[14px] leading-tight text-blk-ink/70 line-through tabular-nums">{was}</p>}
        </div>
        <button
          type="button"
          onClick={onAdd}
          disabled={!!busy}
          className={pillClass({ variant: "ink", size: "btn", className: "flex shrink-0 gap-2 text-[16px] transition-colors hover:bg-blk-green disabled:opacity-50" })}
          aria-live="polite"
        >
          {busy === "cart" ? (
            <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-label={t("Adding", "যোগ হচ্ছে")} />
          ) : added ? (
            <span className="inline-flex items-center gap-1.5 motion-safe:animate-kc-pop">
              <Icon name="check" size={18} className="shrink-0" />
              {t("Added", "যোগ হয়েছে")}
            </span>
          ) : (
            t("Add to bag", "ব্যাগে যোগ করুন")
          )}
        </button>
        <button
          type="button"
          onClick={onBuy}
          disabled={!!busy}
          className="h-12 shrink-0 rounded-full border-2 border-blk-ink bg-blk-lime px-6 text-[16px] font-black text-blk-ink transition-transform hover:-translate-y-0.5 active:translate-y-0.5 disabled:opacity-50"
        >
          {busy === "buy" ? t("Taking you to checkout…", "চেকআউটে নেওয়া হচ্ছে…") : t("Buy now", "এখনই কিনুন")}
        </button>
      </div>
    </div>
  )
}
