"use client"

import { addToCart } from "@lib/data/cart"
import { must } from "@lib/util/must"
import { useT } from "@lib/i18n/client"
import { flyToCart } from "@lib/util/fly-to-cart"
import { useParams } from "next/navigation"
import { useState, useTransition } from "react"

// Adds a single-variant product straight from a product card, with the product
// photo flying into the cart icon.
const LOOK =
  "kc-light inline-flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-full bg-blk-ink px-0 text-[14px] xsmall:px-4 font-bold text-white small:shadow-[3px_3px_0_rgba(16,32,26,0.25)] transition-all duration-300 hover:bg-blk-green disabled:opacity-80"

/** `className` replaces the button's look (the home page's cards use the Figma one); behaviour is the same. */
export default function QuickAdd({
  variantId,
  title,
  className = LOOK,
  iconSize = 16,
  label,
  bag = false,
}: {
  variantId: string
  title: string
  className?: string
  iconSize?: number
  /** words always shown beside the icon (e.g. "Add to bag"); without it the button keeps its short "Add" */
  label?: React.ReactNode
  /** a bag icon instead of the plus */
  bag?: boolean
}) {
  const { countryCode } = useParams() as { countryCode: string }
  const [pending, startTransition] = useTransition()
  const [done, setDone] = useState(false)
  const t = useT()

  const fly = (button: HTMLElement) =>
    flyToCart(button.closest("[data-product-card]")?.querySelector("img") as HTMLImageElement | null)

  const onClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault()
    e.stopPropagation()
    fly(e.currentTarget)
    startTransition(async () => {
      await must(addToCart({ variantId, quantity: 1, countryCode }))
      setDone(true)
      setTimeout(() => setDone(false), 1600)
    })
  }

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={pending}
      aria-label={t(`Add ${title} to cart`, `${title} ব্যাগে যোগ করুন`)}
      className={className}
    >
      {pending ? (
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
      ) : done ? (
        <svg width={iconSize} height={iconSize} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden>
          <path d="m5 12 5 5 9-10" />
        </svg>
      ) : (
        <svg width={iconSize} height={iconSize} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={bag ? 2 : 2.5} strokeLinecap={bag ? "round" : undefined} strokeLinejoin={bag ? "round" : undefined} aria-hidden>
          {bag ? <path d="M6 7h12l1 13H5L6 7Zm3 0V6a3 3 0 0 1 6 0v1" /> : <path d="M12 5v14M5 12h14" />}
        </svg>
      )}
      {label ? <span>{done ? t("Added", "হয়েছে") : label}</span> : <span className="hidden xsmall:inline">{done ? t("Added", "হয়েছে") : t("Add", "যোগ")}</span>}
    </button>
  )
}
