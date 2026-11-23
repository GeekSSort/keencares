"use client"

import { addToCart } from "@lib/data/cart"
import { must } from "@lib/util/must"
import { useT } from "@lib/i18n/client"
import { flyToCart } from "@lib/util/fly-to-cart"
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

export default function QuickAdd({ variantId, title, size = "sm" }: { variantId: string; title: string; size?: keyof typeof SIZE }) {
  const large = size === "lg"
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
      className={`kc-light inline-flex items-center justify-center rounded-full bg-blk-ink text-white transition-all duration-300 hover:bg-blk-green disabled:opacity-80 ${SIZE[size]}`}
    >
      {pending ? (
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
      ) : done ? (
        <svg width={large ? 20 : 16} height={large ? 20 : 16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden>
          <path d="m5 12 5 5 9-10" />
        </svg>
      ) : (
        <svg width={large ? 20 : 16} height={large ? 20 : 16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden>
          <path d="M12 5v14M5 12h14" />
        </svg>
      )}
      <span className="hidden xsmall:inline">{done ? t("Added", "হয়েছে") : t("Add", "যোগ")}</span>
    </button>
  )
}
