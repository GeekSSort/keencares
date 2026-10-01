"use client"

import { convertToLocale } from "@lib/util/money"
import { itemCount } from "@lib/util/cart-groups"
import { HttpTypes } from "@medusajs/types"
import CartLines from "@modules/kc-cart/cart-lines"
import FreeDeliveryBar from "@modules/kc-cart/free-delivery-bar"
import PromoCode from "@modules/kc-cart/promo-code"
import Totals from "@modules/kc-cart/totals"
import { useState } from "react"

/** Right column on desktop; a collapsible bar on phones. */
export default function OrderSummary({ cart }: { cart: HttpTypes.StoreCart }) {
  const [open, setOpen] = useState(false)
  const body = (
    <>
      <FreeDeliveryBar subtotal={Number(cart.item_subtotal ?? cart.subtotal ?? 0)} currency={cart.currency_code} />
      <div className="mt-2 max-h-[46vh] overflow-y-auto pr-1"><CartLines cart={cart} compact /></div>
      <div className="mt-4"><PromoCode cart={cart} /></div>
      <div className="mt-4"><Totals cart={cart} /></div>
    </>
  )
  return (
    <>
      <div className="small:hidden">
        <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center justify-between rounded-3xl border-2 border-blk-ink bg-blk-paper px-5 py-4 text-left">
          <span className="text-[15px] font-bold">{open ? "Hide" : "Show"} order summary ({itemCount(cart)}) <span className={`inline-block transition-transform ${open ? "rotate-180" : ""}`}>▾</span></span>
          <span className="text-[18px] font-black">{convertToLocale({ amount: Number(cart.total), currency_code: cart.currency_code })}</span>
        </button>
        <div className={`grid transition-all duration-500 ${open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
          <div className="overflow-hidden"><div className="pt-4">{body}</div></div>
        </div>
      </div>
      <aside className="hidden self-start rounded-[28px] border-2 border-blk-ink bg-white p-6 shadow-[6px_6px_0_rgb(var(--kc-shadow))] small:sticky small:top-24 small:block">
        <p className="kc-shout mb-3 text-[34px]">Your order</p>
        {body}
      </aside>
    </>
  )
}
