"use client"

import { trackQtyChange } from "@lib/tracking/dom"
import { useT } from "@lib/i18n/client"
import { deleteLineItem, updateLineItem } from "@lib/data/cart"
import { must } from "@lib/util/must"
import { trackBag } from "@lib/util/bag-store"
import { convertToLocale } from "@lib/util/money"
import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Image from "next/image"
import { useOptimistic, useState, useTransition } from "react"

const variantLabel = (item: HttpTypes.StoreCartLineItem) => {
  const title = item.variant_title || item.variant?.title
  return title && !["Default", "Default variant", item.product_title].includes(title) ? title : null
}

export type RemovedLine = { variantId: string; quantity: number; title: string }

/**
 * The bag drawer manages its own lines: it updates them the moment something is tapped and reconciles with what the server returns,
 * without the page being drawn again (that took seconds). `remove` / `setQty` resolve to false when the server refused.
 */
export type DrawerOps = { remove: (item: HttpTypes.StoreCartLineItem) => Promise<boolean>; setQty: (item: HttpTypes.StoreCartLineItem, quantity: number) => Promise<boolean> }

/** One product line: photo, name, price (with the "was" price), quantity stepper and remove. */
export default function LineItem({
  item,
  currency,
  compact = false,
  locked = false,
  card = false,
  onRemoved,
  drawer,
}: {
  item: HttpTypes.StoreCartLineItem
  currency: string
  compact?: boolean
  locked?: boolean // bundle items: no stepper / remove
  card?: boolean // the bag drawer: a soft white card with a big photo, the price under the name and a bin icon
  onRemoved?: (line: RemovedLine) => void
  drawer?: DrawerOps
}) {
  const t = useT()
  const [pending, start] = useTransition()
  const [removing, setRemoving] = useState(false)
  // the number shows the new quantity the moment a stepper button is tapped; if the update fails it goes back by itself
  const [qty, setShownQty] = useOptimistic(Number(item.quantity))
  const [error, setError] = useState<string | null>(null)
  const v: any = item.variant
  const max = v?.manage_inventory && !v?.allow_backorder ? Math.max(1, Number(v?.inventory_quantity ?? 10)) : 20
  const compare = Number((item as any).compare_at_unit_price || 0)
  const unit = Number(item.unit_price)
  const money = (n: number) => convertToLocale({ amount: n, currency_code: currency })

  const setQty = (q: number) => {
    if (drawer) {
      void drawer.setQty(item, q)
      return
    }
    start(async () => {
      setError(null)
      setShownQty(q)
      try {
        await trackBag(q - Number(item.quantity), () => must(updateLineItem({ lineId: item.id, quantity: q })))
        trackQtyChange(item as any, q - Number(item.quantity))
      } catch (e: any) {
        setError(e?.message || t("Couldn't update", "বদলানো যায়নি"))
      }
    })
  }
  const remove = () => {
    if (drawer) {
      // the drawer drops the line from its own list at once (this row disappears), and offers Undo when the server has confirmed
      void drawer.remove(item).then((ok) => {
        if (ok && item.variant_id) onRemoved?.({ variantId: item.variant_id, quantity: Number(item.quantity), title: item.product_title || item.title || t("Item", "পণ্য") })
      })
      return
    }
    setRemoving(true)
    start(async () => {
      try {
        await trackBag(-Number(item.quantity), () => must(deleteLineItem(item.id)))
        trackQtyChange(item as any, -Number(item.quantity))
        if (item.variant_id) onRemoved?.({ variantId: item.variant_id, quantity: Number(item.quantity), title: item.product_title || item.title || t("Item", "পণ্য") })
      } catch (e: any) {
        setRemoving(false)
        setError(e?.message || t("Couldn't remove", "সরানো যায়নি"))
      }
    })
  }

  const trash = <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden><path d="M4 7h16M9 7V4h6v3m-8 0 1 13h8l1-13" /></svg>
  const price = (
    <>
      <p className={`font-bold text-[16px] small:font-black ${compact ? "small:text-[16px]" : "small:text-[16px]"}`}>{money(unit * qty)}</p>
      {compare > unit && <p className="text-[12px] font-semibold text-blk-ink/70 line-through">{money(compare * qty)}</p>}
    </>
  )

  // phones: iOS list row (64px white well, price under the title, compact stepper on the right).
  // desktop (small:) keeps the original card row.
  return (
    <li
      className={`flex gap-3 ${card ? "gap-4 rounded-[24px] bg-white p-3.5" : `py-3 ${compact ? "" : "small:py-4"}`} transition-all duration-500 ${removing ? "pointer-events-none translate-x-8 opacity-0" : "motion-safe:animate-kc-fade-up"} ${pending && !removing ? "opacity-60" : ""}`}
      data-testid="product-row"
    >
      <LocalizedClientLink href={`/products/${item.product_handle}`} aria-hidden tabIndex={-1} className={card ? "relative h-[92px] w-[92px] shrink-0 overflow-hidden rounded-2xl bg-blk-photo" : `relative h-16 w-16 shrink-0 overflow-hidden rounded-xl border-2 border-blk-ink bg-blk-photo small:rounded-2xl ${compact ? "" : "small:h-24 small:w-24"}`}>
        {item.thumbnail && <Image src={item.thumbnail} alt="" fill sizes="96px" className={`object-contain ${card ? "p-2 mix-blend-multiply" : "p-1.5 small:mix-blend-multiply"}`} />}
      </LocalizedClientLink>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <LocalizedClientLink href={`/products/${item.product_handle}`} className={`block max-small:-my-3 max-small:py-3 text-[16px] leading-snug text-blk-ink hover:underline ${card ? "font-bold" : `font-semibold ${compact ? "small:text-[14px]" : "small:text-[16px]"}`}`} data-testid="product-title">
              {/* the clamp is on an inner span: with the phone's 44px tap padding on the link itself, overflow:hidden stopped at the padding edge and a third line showed behind the price */}
              <span className="line-clamp-2">{item.product_title || item.title}</span>
            </LocalizedClientLink>
            {variantLabel(item) && <p className="text-[14px] text-blk-ink/70">{variantLabel(item)}</p>}
          </div>
          <div className={`${card ? "hidden" : "hidden small:block"} shrink-0 text-right`}>{price}</div>
        </div>
        <div className={`mt-auto flex items-center justify-between gap-3 pt-2 ${locked ? "small:hidden" : ""}`}>
          <div className={`min-w-0 ${card ? "" : "small:hidden"}`}>{price}</div>
          {!locked && (
            <div className="flex shrink-0 items-center gap-1 small:contents">
              <div className={`flex h-11 items-center overflow-hidden rounded-full ${card ? "bg-blk-sage" : "bg-blk-paper small:border-2 small:border-blk-ink small:bg-white"}`} role="group" aria-label={t(`Quantity for ${item.product_title}`, `${item.product_title} এর পরিমাণ`)}>
                <button onClick={() => (qty <= 1 ? remove() : setQty(qty - 1))} disabled={pending} className="flex h-full w-11 items-center justify-center text-[18px] font-bold transition-colors active:bg-blk-ink/10 hover:bg-blk-lime disabled:opacity-40" aria-label={qty <= 1 ? t("Remove", "সরান") : t("One less", "একটি কমান")}>
                  {qty <= 1 ? trash : "−"}
                </button>
                <span key={String(qty)} className="w-7 text-center text-[16px] font-black tabular-nums motion-safe:animate-kc-pop" data-testid="product-quantity">{qty}</span>
                <button onClick={() => setQty(qty + 1)} disabled={pending || qty >= max} className="flex h-full w-11 items-center justify-center text-[18px] font-bold transition-colors active:bg-blk-ink/10 hover:bg-blk-lime disabled:opacity-40" aria-label={t("One more", "একটি বাড়ান")}>+</button>
              </div>
              <button onClick={remove} disabled={pending} aria-label={t("Remove", "সরান")} className={`${card ? "order-last hover:bg-blk-sage hover:text-red-700" : "order-first small:order-none"} h-11 w-11 ${qty <= 1 ? "hidden" : "flex"} items-center justify-center rounded-full text-blk-ink/70 active:bg-blk-paper small:block small:h-11 small:w-auto small:px-2 small:rounded-none small:text-[14px] small:font-bold small:text-blk-ink/70 small:underline-offset-4 small:hover:text-red-700 small:hover:underline`} data-testid="product-delete-button">
                <span className={card ? "" : "small:hidden"}>{trash}</span>
                <span className={card ? "hidden" : "hidden small:inline"}>{t("Remove", "সরান")}</span>
              </button>
            </div>
          )}
        </div>
        {error && <p role="alert" className="mt-1 text-[14px] font-semibold text-red-700">{error}</p>}
      </div>
    </li>
  )
}
