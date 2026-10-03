"use client"

import { addToCart } from "@lib/data/cart"
import { flyToCart } from "@lib/util/fly-to-cart"
import { useParams } from "next/navigation"
import { useState, useTransition } from "react"

// Adds a single-variant product straight from a product card, with the product
// photo flying into the cart icon.
export default function QuickAdd({ variantId, title, big = false }: { variantId: string; title: string; big?: boolean }) {
  const { countryCode } = useParams() as { countryCode: string }
  const [pending, startTransition] = useTransition()
  const [done, setDone] = useState(false)

  const fly = (button: HTMLElement) =>
    flyToCart(button.closest("[data-product-card]")?.querySelector("img") as HTMLImageElement | null)

  const onClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault()
    e.stopPropagation()
    fly(e.currentTarget)
    startTransition(async () => {
      await addToCart({ variantId, quantity: 1, countryCode })
      setDone(true)
      setTimeout(() => setDone(false), 1600)
    })
  }

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={pending}
      aria-label={`Add ${title} to cart`}
      className={big ? "inline-flex h-14 items-center justify-center gap-2.5 rounded-full border-2 border-blk-ink bg-blk-ink px-8 text-[16px] font-bold text-white shadow-[4px_4px_0_rgba(0,0,0,0.25)] transition-transform hover:-translate-y-0.5 active:translate-y-0.5 disabled:opacity-70" : "inline-flex h-10 min-w-10 items-center justify-center gap-1.5 rounded-full bg-blk-ink px-0 text-[14px] xsmall:h-11 xsmall:px-4 font-bold text-white small:shadow-[3px_3px_0_rgba(16,32,26,0.25)] transition-all duration-300 hover:bg-blk-green disabled:opacity-80"}
    >
      {pending ? (
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
      ) : done ? (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden>
          <path d="m5 12 5 5 9-10" />
        </svg>
      ) : (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden>
          <path d="M12 5v14M5 12h14" />
        </svg>
      )}
      <span className={big ? "" : "hidden xsmall:inline"}>{done ? "Added" : big ? "Add to bag" : "Add"}</span>
    </button>
  )
}
