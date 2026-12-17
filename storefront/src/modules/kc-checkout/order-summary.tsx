"use client"

import { freeDeliveryBase } from "@lib/util/delivery"
import { useT } from "@lib/i18n/client"
import { shelfSubtotal } from "@lib/util/tax"

import { convertToLocale } from "@lib/util/money"
import { itemCount } from "@lib/util/cart-groups"
import { HttpTypes } from "@medusajs/types"
import CartLines from "@modules/kc-cart/cart-lines"
import FreeDeliveryBar from "@modules/kc-cart/free-delivery-bar"
import PromoCode from "@modules/kc-cart/promo-code"
import Totals from "@modules/kc-cart/totals"
import { Icon } from "@modules/common/icons/kc-icons"
import { useState } from "react"

/** Right column on desktop; a collapsible bar on phones. */
export default function OrderSummary({ cart }: { cart: HttpTypes.StoreCart }) {
  const [open, setOpen] = useState(false)
  const t = useT()
  const lines = cart.items || []
  const firstName = lines[0]?.product_title || lines[0]?.title || ""
  const others = lines.length - 1
  // `promo`: the code box. Only the computer column has it; on phones it is in the checkout form (checkout-form.tsx).
  const body = (promo: boolean) => (
    <>
      <FreeDeliveryBar subtotal={freeDeliveryBase(cart)} currency={cart.currency_code} />
      <div className="mt-2 max-h-[46vh] overflow-y-auto pr-1"><CartLines cart={cart} compact /></div>
      {promo && <div className="mt-4"><PromoCode cart={cart} /></div>}
      <div className="mt-4"><Totals cart={cart} /></div>
    </>
  )
  return (
    <>
      {/* phones: one collapsible row at the top of the form */}
      <div className="overflow-hidden rounded-2xl bg-white small:hidden">
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex min-h-[52px] w-full items-center gap-3 px-4 py-2.5 text-left transition-colors active:bg-blk-paper">
          <span className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-[8px] bg-blk-lime text-blk-ink"><Icon name="bag" size={18} /></span>
          <span className="min-w-0 flex-1 text-[16px]">
            {open ? t("Hide order summary", "অর্ডারের হিসাব লুকান") : t("Show order summary", "অর্ডারের হিসাব দেখুন")}
            {/* the first product's name, so the shopper sees what they are buying without opening the list */}
            <span className="block truncate text-[14px] text-blk-ink/70" data-testid="summary-what">
              {firstName ? `${firstName}${others > 0 ? t(` + ${others} more`, ` + আরও ${others}টি`) : ""}` : t(`${itemCount(cart)} ${itemCount(cart) === 1 ? "item" : "items"}`, `${itemCount(cart)}টি পণ্য`)}
            </span>
          </span>
          <span className="shrink-0 text-[16px] font-bold tabular-nums">{convertToLocale({ amount: Number(cart.total), currency_code: cart.currency_code })}</span>
          <Icon name="down" size={18} className={`shrink-0 text-blk-ink/70 transition-transform duration-300 ${open ? "rotate-180" : ""}`} />
        </button>
        <div className={`grid transition-all duration-300 ${open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`} aria-hidden={!open}>
          <div className="overflow-hidden">
            <div className="border-t border-blk-ink/10 px-4 pb-4 pt-3" inert={!open}>{body(false)}</div>
          </div>
        </div>
      </div>
      <aside className="hidden self-start rounded-[22px] border border-blk-ink/15 bg-white p-6 shadow-[0_1px_2px_rgba(14,40,26,0.06),0_8px_24px_rgba(14,40,26,0.07)] small:sticky small:top-24 small:block">
        <p className="kc-shout mb-3 text-[36px]">{t("Your order", "আপনার অর্ডার")}</p>
        {body(true)}
      </aside>
    </>
  )
}
