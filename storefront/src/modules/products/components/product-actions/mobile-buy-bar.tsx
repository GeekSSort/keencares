"use client"

import { HttpTypes } from "@medusajs/types"

/** Sticky bottom bar on phones once the main buttons scroll away. */
export default function MobileBuyBar({
  product, price, canBuy, busy, show, label, onAdd, onBuy,
}: {
  product: HttpTypes.StoreProduct
  price?: string
  canBuy: boolean
  busy: boolean
  show: boolean
  label: string
  onAdd: () => void
  onBuy: () => void
}) {
  return (
    <div
      className={`fixed inset-x-0 bottom-0 z-40 border-t-2 border-blk-ink bg-white/95 px-3 pb-[max(env(safe-area-inset-bottom),12px)] pt-3 backdrop-blur transition-transform duration-500 [transition-timing-function:cubic-bezier(0.34,1.4,0.64,1)] small:hidden ${show ? "translate-y-0" : "translate-y-full"}`}
      aria-hidden={!show}
    >
      <div className="flex items-center gap-3">
        {product.thumbnail && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={product.thumbnail} alt="" className="h-12 w-12 shrink-0 rounded-xl bg-kc-mint object-contain p-1" />
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-semibold text-blk-ink/70">{product.title}</p>
          <p className="text-[18px] font-black leading-tight">{price}</p>
        </div>
        <button onClick={onAdd} disabled={busy} tabIndex={show ? 0 : -1}
          className="h-12 rounded-full border-2 border-blk-ink bg-blk-ink px-4 text-[15px] font-bold text-white disabled:opacity-60">
          {label}
        </button>
        {canBuy && (
          <button onClick={onBuy} disabled={busy} tabIndex={show ? 0 : -1}
            className="h-12 rounded-full border-2 border-blk-ink bg-blk-lime px-4 text-[15px] font-black text-blk-ink disabled:opacity-60">
            Buy
          </button>
        )}
      </div>
    </div>
  )
}
