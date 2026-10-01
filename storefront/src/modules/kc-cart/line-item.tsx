"use client"

import { deleteLineItem, updateLineItem } from "@lib/data/cart"
import { convertToLocale } from "@lib/util/money"
import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Image from "next/image"
import { useState, useTransition } from "react"

const variantLabel = (item: HttpTypes.StoreCartLineItem) => {
  const t = item.variant_title || item.variant?.title
  return t && !["Default", "Default variant", item.product_title].includes(t) ? t : null
}

/** One product line: photo, name, price (with the "was" price), quantity stepper and remove. */
export default function LineItem({
  item,
  currency,
  compact = false,
  locked = false,
}: {
  item: HttpTypes.StoreCartLineItem
  currency: string
  compact?: boolean
  locked?: boolean // bundle items: no stepper / remove
}) {
  const [pending, start] = useTransition()
  const [removing, setRemoving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const v: any = item.variant
  const max = v?.manage_inventory && !v?.allow_backorder ? Math.max(1, Number(v?.inventory_quantity ?? 10)) : 20
  const compare = Number((item as any).compare_at_unit_price || 0)
  const unit = Number(item.unit_price)
  const money = (n: number) => convertToLocale({ amount: n, currency_code: currency })

  const setQty = (q: number) =>
    start(async () => {
      setError(null)
      try {
        await updateLineItem({ lineId: item.id, quantity: q })
      } catch (e: any) {
        setError(e?.message || "Couldn't update")
      }
    })
  const remove = () => {
    setRemoving(true)
    start(async () => {
      try {
        await deleteLineItem(item.id)
      } catch (e: any) {
        setRemoving(false)
        setError(e?.message || "Couldn't remove")
      }
    })
  }

  return (
    <li
      className={`flex gap-3 ${compact ? "py-3" : "py-4"} transition-all duration-500 ${removing ? "pointer-events-none translate-x-8 opacity-0" : "motion-safe:animate-kc-fade-up"} ${pending && !removing ? "opacity-60" : ""}`}
      data-testid="product-row"
    >
      <LocalizedClientLink href={`/products/${item.product_handle}`} className={`relative shrink-0 overflow-hidden rounded-2xl border-2 border-blk-ink bg-kc-mint ${compact ? "h-16 w-16" : "h-24 w-24"}`}>
        {item.thumbnail && <Image src={item.thumbnail} alt="" fill sizes="96px" className="object-contain p-1.5 mix-blend-multiply" />}
      </LocalizedClientLink>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <LocalizedClientLink href={`/products/${item.product_handle}`} className={`font-semibold leading-snug text-blk-ink hover:underline line-clamp-2 ${compact ? "text-[14px]" : "text-[16px]"}`} data-testid="product-title">
              {item.product_title || item.title}
            </LocalizedClientLink>
            {variantLabel(item) && <p className="text-[13px] text-blk-ink/60">{variantLabel(item)}</p>}
          </div>
          <div className="shrink-0 text-right">
            <p className={`font-black ${compact ? "text-[15px]" : "text-[17px]"}`}>{money(unit * Number(item.quantity))}</p>
            {compare > unit && <p className="text-[12px] font-semibold text-blk-ink/40 line-through">{money(compare * Number(item.quantity))}</p>}
          </div>
        </div>
        {!locked && (
          <div className="mt-auto flex items-center justify-between gap-3 pt-2">
            <div className="flex h-9 items-center overflow-hidden rounded-full border-2 border-blk-ink bg-white" role="group" aria-label={`Quantity for ${item.product_title}`}>
              <button onClick={() => (Number(item.quantity) <= 1 ? remove() : setQty(Number(item.quantity) - 1))} disabled={pending} className="flex h-full w-9 items-center justify-center text-[18px] font-bold transition-colors hover:bg-blk-lime disabled:opacity-40" aria-label={Number(item.quantity) <= 1 ? "Remove" : "One less"}>
                {Number(item.quantity) <= 1 ? (
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden><path d="M4 7h16M9 7V4h6v3m-8 0 1 13h8l1-13" /></svg>
                ) : "−"}
              </button>
              <span key={String(item.quantity)} className="w-7 text-center text-[15px] font-black tabular-nums motion-safe:animate-kc-pop" data-testid="product-quantity">{item.quantity}</span>
              <button onClick={() => setQty(Number(item.quantity) + 1)} disabled={pending || Number(item.quantity) >= max} className="flex h-full w-9 items-center justify-center text-[18px] font-bold transition-colors hover:bg-blk-lime disabled:opacity-40" aria-label="One more">+</button>
            </div>
            <button onClick={remove} disabled={pending} className="text-[13px] font-bold text-blk-ink/50 underline-offset-4 hover:text-red-700 hover:underline" data-testid="product-delete-button">
              Remove
            </button>
          </div>
        )}
        {error && <p role="alert" className="mt-1 text-[13px] font-semibold text-red-700">{error}</p>}
      </div>
    </li>
  )
}
