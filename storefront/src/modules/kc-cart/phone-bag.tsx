"use client"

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
  const [open, setOpen] = useState(false)
  const codes = (cart.promotions || []).filter((p) => p.code && !p.is_automatic).map((p) => p.code!)
  return (
    <>
      <ListGroup>
        <ListRow
          icon="tag"
          tint="bg-blk-rose text-blk-ink"
          title="Promo code"
          value={codes.length ? <span className="font-semibold text-blk-green">{codes.join(", ")}</span> : "Add"}
          onClick={() => setOpen(true)}
        />
      </ListGroup>
      <Sheet open={open} onClose={() => setOpen(false)} title="Promo code">
        <p className="mb-3 text-[15px] text-blk-ink/60">Enter a code from an SMS, a post or a friend. It&apos;s applied to this bag straight away.</p>
        <PromoCode cart={cart} startOpen />
      </Sheet>
    </>
  )
}

export function PhoneTotals({ cart }: { cart: HttpTypes.StoreCart }) {
  const money = (n: number) => convertToLocale({ amount: n, currency_code: cart.currency_code })
  const compare = (cart.items || []).reduce((s, i: any) => s + Number(i.compare_at_unit_price || i.unit_price) * Number(i.quantity), 0)
  const itemSub = Number(cart.item_subtotal ?? cart.subtotal ?? 0)
  const priceSavings = Math.max(0, compare - itemSub)
  const discount = Number(cart.discount_total || 0)
  const hasShipping = (cart.shipping_methods || []).length > 0
  const shipping = Number(cart.shipping_total || 0)
  const saved = priceSavings + discount
  return (
    <ListGroup title="Summary" footer={saved > 0 ? <span className="font-semibold text-blk-green">You save {money(saved)} on this order.</span> : undefined}>
      <ListRow title="Items" value={<span className="text-blk-ink">{money(compare || itemSub)}</span>} />
      {priceSavings > 0 && <ListRow title="Offers & bundles" value={<span className="text-blk-green">−{money(priceSavings)}</span>} />}
      {discount > 0 && <ListRow title="Promo code" value={<span className="text-blk-green">−{money(discount)}</span>} />}
      <ListRow title="Delivery" value={hasShipping ? (shipping ? <span className="text-blk-ink">{money(shipping)}</span> : <span className="text-blk-green">Free</span>) : "At checkout"} />
      <ListRow title={<span className="font-bold">Total</span>} value={<span className="text-[17px] font-bold text-blk-ink">{money(Number(cart.total))}</span>} />
    </ListGroup>
  )
}

/** Sticky action bar above the tab bar. */
export function PhoneCheckoutBar({ cart }: { cart: HttpTypes.StoreCart }) {
  const total = convertToLocale({ amount: Number(cart.total), currency_code: cart.currency_code })
  return (
    <div className="fixed inset-x-0 bottom-[calc(54px+env(safe-area-inset-bottom))] z-50 border-t border-blk-ink/10 bg-white/85 px-4 pb-3 pt-3 backdrop-blur-xl backdrop-saturate-150 small:hidden">
      <div className="flex items-center gap-4">
        <div className="shrink-0">
          <p className="text-[13px] leading-tight text-blk-ink/55">Total</p>
          <p key={total} className="text-[20px] font-extrabold leading-tight tabular-nums motion-safe:animate-kc-pop">{total}</p>
        </div>
        <LocalizedClientLink
          href="/checkout"
          className="flex h-[50px] min-w-0 flex-1 items-center justify-center gap-2 rounded-[14px] bg-blk-green text-[17px] font-semibold text-white transition-transform active:scale-[0.98] active:opacity-90"
        >
          <Icon name="lock" size={18} className="shrink-0" />
          Checkout
        </LocalizedClientLink>
      </div>
    </div>
  )
}
