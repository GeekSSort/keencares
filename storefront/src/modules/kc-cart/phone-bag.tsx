"use client"

import { useFreeDeliveryOver } from "@modules/common/components/free-delivery"
import { deliveryIsFree } from "@lib/util/delivery"
import { useT } from "@lib/i18n/client"
import { shelfSubtotal, taxLine } from "@lib/util/tax"

import { convertToLocale } from "@lib/util/money"
import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Icon } from "@modules/common/icons/kc-icons"
import { ListGroup, ListRow } from "@modules/mobile/list"
import Sheet from "@modules/mobile/sheet"
import { useState } from "react"
import PromoCode from "./promo-code"

/** Phone-only bag extras: promo code row (opens a sheet), totals list and the sticky checkout bar. */
export function PhonePromoRow({ cart }: { cart: HttpTypes.StoreCart }) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const codes = (cart.promotions || []).filter((p) => p.code && !p.is_automatic).map((p) => p.code!)
  return (
    <>
      <ListGroup>
        <ListRow
          icon="tag"
          tint="bg-blk-ink text-white"
          title={t("Promo code", "প্রোমো কোড")}
          value={codes.length ? <span className="font-semibold text-blk-leaf">{codes.join(", ")}</span> : t("Add", "যোগ করুন")}
          onClick={() => setOpen(true)}
        />
      </ListGroup>
      <Sheet open={open} onClose={() => setOpen(false)} title={t("Promo code", "প্রোমো কোড")} typing>
        <p className="mb-3 text-[16px] text-blk-ink/70">{t("Enter a code from an SMS, a post or a friend. It's applied to this bag straight away.", "SMS, পোস্ট বা বন্ধুর কাছ থেকে পাওয়া কোডটি লিখুন। সঙ্গে সঙ্গে এই ব্যাগে ছাড় বসে যাবে।")}</p>
        <PromoCode cart={cart} startOpen />
      </Sheet>
    </>
  )
}

export function PhoneTotals({ cart }: { cart: HttpTypes.StoreCart }) {
  const t = useT()
  const freeOver = useFreeDeliveryOver()
  const money = (n: number) => convertToLocale({ amount: n, currency_code: cart.currency_code })
  const compare = (cart.items || []).reduce((s, i: any) => s + Number(i.compare_at_unit_price || i.unit_price) * Number(i.quantity), 0)
  const itemSub = shelfSubtotal(cart)
  const priceSavings = Math.max(0, compare - itemSub)
  const discount = Number(cart.discount_total || 0)
  const hasShipping = (cart.shipping_methods || []).length > 0
  const shipping = Number(cart.shipping_total || 0)
  const saved = priceSavings + discount
  const tax = taxLine(cart)
  const freeAnyway = !hasShipping && deliveryIsFree(cart, freeOver)
  return (
    <ListGroup title={t("Summary", "হিসাব")} footer={saved > 0 ? <span className="font-semibold text-blk-leaf">{t(`You save ${money(saved)} on this order.`, `এই অর্ডারে আপনার সাশ্রয় ${money(saved)}।`)}</span> : undefined}>
      <ListRow title={t("Items", "পণ্যের দাম")} value={<span className="text-blk-ink">{money(compare || itemSub)}</span>} />
      {priceSavings > 0 && <ListRow title={t("Offers & bundles", "অফার ও কম্বো")} value={<span className="text-blk-leaf">−{money(priceSavings)}</span>} />}
      {discount > 0 && <ListRow title={t("Promo code", "প্রোমো কোড")} value={<span className="text-blk-leaf">−{money(discount)}</span>} />}
      <ListRow title={t("Delivery", "ডেলিভারি")} value={hasShipping || freeAnyway ? (shipping ? <span className="text-blk-ink">{money(shipping)}</span> : <span className="text-blk-leaf">{t("Free", "ফ্রি")}</span>) : t("At checkout", "চেকআউটে")} />
      {tax && !tax.included && <ListRow title={tax.name} value={<span className="text-blk-ink">{money(tax.amount)}</span>} />}
      <ListRow title={<span className="font-bold">{t("Total", "মোট")}</span>} value={<span className="text-[16px] font-bold text-blk-ink">{money(Number(cart.total))}</span>} />
      {tax?.included && <ListRow title={t(`Includes ${tax.name}`, `${tax.name} সহ`)} value={money(tax.amount)} />}
    </ListGroup>
  )
}

/** Sticky action bar above the tab bar. */
export function PhoneCheckoutBar({ cart }: { cart: HttpTypes.StoreCart }) {
  const t = useT()
  const total = convertToLocale({ amount: Number(cart.total), currency_code: cart.currency_code })
  return (
    <div className="fixed landshort:static inset-x-0 bottom-[calc(var(--kc-tab)+env(safe-area-inset-bottom))] z-50 border-t border-blk-ink/10 bg-white/85 px-4 pb-3 pt-3 backdrop-blur-xl backdrop-saturate-150 small:hidden">
      <div className="flex items-center gap-4">
        <div className="shrink-0">
          <p className="text-[14px] leading-tight text-blk-ink/70">{t("Total", "মোট")}</p>
          <p key={total} className="text-[20px] font-extrabold leading-tight tabular-nums motion-safe:animate-kc-pop">{total}</p>
        </div>
        <LocalizedClientLink
          href="/checkout"
          className="flex h-[50px] min-w-0 flex-1 items-center justify-center gap-2 rounded-[14px] bg-blk-green text-[16px] font-semibold text-white transition-transform active:scale-[0.98] active:opacity-90"
        >
          <Icon name="lock" size={18} className="shrink-0" />
          {t("Checkout", "চেকআউট")}
        </LocalizedClientLink>
      </div>
    </div>
  )
}
