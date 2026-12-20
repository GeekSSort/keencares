"use client"

import { addToCart } from "@lib/data/cart"
import { must } from "@lib/util/must"
import { trackBag } from "@lib/util/bag-store"
import { useT } from "@lib/i18n/client"
import { announceAdded, flyToCart } from "@lib/util/fly-to-cart"
import { trackCardAdd } from "@lib/tracking/dom"
import { useParams } from "next/navigation"
import { useState, useTransition } from "react"

// Adds a single-variant product straight from a product card, with the product
// photo flying into the cart icon. Sizes: sm = the compact default · md = product cards (icon only on phones, a big "+ Add" on wide
// screens) · lg = the hero's deal card.
const SIZE = {
  sm: "h-11 min-w-11 gap-1.5 px-0 text-[14px] font-bold xsmall:px-4 small:shadow-[3px_3px_0_rgba(14,40,26,0.25)]",
  md: "h-11 min-w-11 gap-1.5 px-0 text-[14px] font-bold xsmall:px-4 small:uh-[48] small:gap-2 small:upx-[24] small:fs-[20] small:font-semibold",
  lg: "h-[46px] gap-2.5 px-8 text-[20px] font-semibold",
} as const

/**
 * `size` picks one of the looks above. `className` replaces the look altogether (the Winter page's Figma cards pass their own), with
 * `iconSize`, `label` and `bag` for them; the behaviour is the same either way.
 */
export default function QuickAdd({
  variantId,
  title,
  size = "sm",
  className,
  iconSize,
  label,
  bag = false,
}: {
  variantId: string
  title: string
  size?: keyof typeof SIZE
  className?: string
  iconSize?: number
  /** words always shown beside the icon (e.g. "Add to bag"); without it the button keeps its short "Add" */
  label?: React.ReactNode
  /** a bag icon instead of the plus */
  bag?: boolean
}) {
  const icon = iconSize ?? (size === "lg" ? 20 : 16)
  const { countryCode } = useParams() as { countryCode: string }
  const [pending, startTransition] = useTransition()
  const [done, setDone] = useState(false)
  const [failed, setFailed] = useState(false)
  const t = useT()

  const cardPhoto = (button: HTMLElement) => button.closest("[data-product-card]")?.querySelector("img") as HTMLImageElement | null

  const onClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault()
    e.stopPropagation()
    const button = e.currentTarget
    setFailed(false)
    // Answer at the tap: the picture flies, the tick shows and the bag count has moved (trackBag) before the server has said a word; the
    // server confirms in well under a second, without drawing the page again (`quiet`). If it fails, the button goes back and turns
    // red with a retry label, and the count is taken back out. The analytics "add to cart" fires only once the add really succeeded.
    const photo = cardPhoto(button)
    flyToCart(photo, { announce: false })
    setDone(true)
    const reset = setTimeout(() => setDone(false), 1600)
    startTransition(async () => {
      try {
        // `line`: the Bag page (and its loading screen) shows this product as "Adding..." straight away if the shopper taps Bag before it lands
        await trackBag(1, () => must(addToCart({ variantId, quantity: 1, countryCode, quiet: true })), {
          kind: "add",
          line: { variantId, title, thumbnail: photo?.currentSrc || photo?.src || null, quantity: 1 },
        })
        announceAdded()
        trackCardAdd(button, { variantId, title })
      } catch {
        clearTimeout(reset)
        setDone(false)
        setFailed(true)
        setTimeout(() => setFailed(false), 4000)
      }
    })
  }

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={pending}
      aria-label={label ? undefined : t(`Add ${title} to cart`, `${title} ব্যাগে যোগ করুন`)}
      className={`${className ?? `kc-light inline-flex items-center justify-center rounded-full bg-blk-ink text-white transition-all duration-300 hover:bg-blk-green disabled:opacity-80 ${SIZE[size]}`}${failed ? " !bg-red-700 !text-white" : ""}`}
    >
      <span role="status" className="sr-only">
        {failed ? t("Could not add. Check your connection and try again.", "যোগ করা যায়নি। ইন্টারনেট দেখে আবার চেষ্টা করুন।") : ""}
      </span>
      {failed ? (
        <svg width={icon} height={icon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden>
          <path d="M12 6v8M12 18h.01" />
        </svg>
      ) : done ? (
        <svg width={icon} height={icon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden>
          <path d="m5 12 5 5 9-10" />
        </svg>
      ) : pending ? (
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
      ) : (
        <svg width={icon} height={icon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={bag ? 2 : 2.5} strokeLinecap={bag ? "round" : undefined} strokeLinejoin={bag ? "round" : undefined} aria-hidden>
          {bag ? <path d="M6 7h12l1 13H5L6 7Zm3 0V6a3 3 0 0 1 6 0v1" /> : <path d="M12 5v14M5 12h14" />}
        </svg>
      )}
      {label ? <><span>{failed ? t("Try again", "আবার") : done ? t("Added", "হয়েছে") : label}</span><span className="sr-only"> {title}</span></> : <span className="hidden xsmall:inline">{failed ? t("Retry", "আবার") : done ? t("Added", "হয়েছে") : t("Add", "যোগ")}</span>}
    </button>
  )
}
