"use client"

import { useFreeDeliveryOver } from "@modules/common/components/free-delivery"
import { deliveryIsFree } from "@lib/util/delivery"
import { useT } from "@lib/i18n/client"
import { convertToLocale } from "@lib/util/money"
import { shelfSubtotal, taxLine } from "@lib/util/tax"
import { HttpTypes } from "@medusajs/types"

/** Subtotal / delivery / savings / total. */
export default function Totals({ cart, showShipping = true }: { cart: HttpTypes.StoreCart; showShipping?: boolean }) {
  const t = useT()
  const c = cart.currency_code
  const money = (n: number) => convertToLocale({ amount: n, currency_code: c })
  const compare = (cart.items || []).reduce((s, i: any) => s + Number(i.compare_at_unit_price || i.unit_price) * Number(i.quantity), 0)
  const itemSub = shelfSubtotal(cart)
  const tax = taxLine(cart)
  const priceSavings = Math.max(0, compare - itemSub)
  const discount = Number(cart.discount_total || 0)
  const hasShipping = (cart.shipping_methods || []).length > 0
  const shipping = Number(cart.shipping_total || 0)
  // no delivery method yet, but the bag is over the free-delivery amount: it is free whatever district is chosen, so say so (F-09)
  const freeOver = useFreeDeliveryOver()
  const freeAnyway = !hasShipping && deliveryIsFree(cart, freeOver)
  return (
    <div className="grid gap-2 text-[16px]">
      <dl className="grid gap-2" data-testid="cart-totals">
        <div className="flex justify-between"><dt className="text-blk-ink/70">{t("Items", "পণ্যের দাম")}</dt><dd className="font-bold" data-testid="cart-subtotal">{money(compare || itemSub)}</dd></div>
        {priceSavings > 0 && <div className="flex justify-between text-blk-leaf"><dt>{t("Offers & bundles", "অফার ও কম্বো")}</dt><dd className="font-bold">−{money(priceSavings)}</dd></div>}
        {discount > 0 && <div className="flex justify-between text-blk-leaf"><dt>{t("Promo code", "প্রোমো কোড")}</dt><dd className="font-bold" data-testid="cart-discount">−{money(discount)}</dd></div>}
        {showShipping && (
          <div className="flex justify-between">
            <dt className="text-blk-ink/70">{t("Delivery", "ডেলিভারি")}</dt>
            <dd className="font-bold" data-testid="cart-shipping">{hasShipping || freeAnyway ? (shipping ? money(shipping) : <span className="text-blk-leaf">{t("Free", "ফ্রি")}</span>) : <span className="text-blk-ink/70 font-semibold">{t("At checkout", "চেকআউটে")}</span>}</dd>
          </div>
        )}
        {/* tax added on top is a line of its own; tax already inside the prices is only mentioned under the total */}
        {tax && !tax.included && <div className="flex justify-between"><dt className="text-blk-ink/70">{tax.name}</dt><dd className="font-bold" data-testid="cart-taxes">{money(tax.amount)}</dd></div>}
        <div className="mt-1 flex items-baseline justify-between border-t-2 border-blk-ink pt-3">
          <dt className="text-[16px] font-black">{t("Total", "মোট")}</dt>
          <dd key={Number(cart.total)} className="kc-shout text-[32px] leading-none motion-safe:animate-kc-pop small:text-[36px]" data-testid="cart-total">{money(Number(cart.total))}</dd>
        </div>
      </dl>
      {tax?.included && <p className="text-right text-[14px] text-blk-ink/70" data-testid="cart-taxes">{t(`Includes ${tax.name} ${money(tax.amount)}`, `${tax.name} ${money(tax.amount)} সহ`)}</p>}
      {priceSavings + discount > 0 && (
        <p className="rounded-full bg-blk-lime px-3 py-1.5 text-center text-[14px] font-black motion-safe:animate-kc-fade-up">{t(`You save ${money(priceSavings + discount)} on this order`, `এই অর্ডারে আপনার সাশ্রয় ${money(priceSavings + discount)}`)}</p>
      )}
    </div>
  )
}
