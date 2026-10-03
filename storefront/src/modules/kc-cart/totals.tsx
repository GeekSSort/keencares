import { convertToLocale } from "@lib/util/money"
import { HttpTypes } from "@medusajs/types"

/** Subtotal / delivery / savings / total. */
export default function Totals({ cart, showShipping = true }: { cart: HttpTypes.StoreCart; showShipping?: boolean }) {
  const c = cart.currency_code
  const money = (n: number) => convertToLocale({ amount: n, currency_code: c })
  const compare = (cart.items || []).reduce((s, i: any) => s + Number(i.compare_at_unit_price || i.unit_price) * Number(i.quantity), 0)
  const itemSub = Number(cart.item_subtotal ?? cart.subtotal ?? 0)
  const priceSavings = Math.max(0, compare - itemSub)
  const discount = Number(cart.discount_total || 0)
  const hasShipping = (cart.shipping_methods || []).length > 0
  const shipping = Number(cart.shipping_total || 0)
  return (
    <div className="grid gap-2 text-[16px]">
      <dl className="grid gap-2" data-testid="cart-totals">
        <div className="flex justify-between"><dt className="text-blk-ink/70">Items</dt><dd className="font-bold" data-testid="cart-subtotal">{money(compare || itemSub)}</dd></div>
        {priceSavings > 0 && <div className="flex justify-between text-blk-leaf"><dt>Offers &amp; bundles</dt><dd className="font-bold">−{money(priceSavings)}</dd></div>}
        {discount > 0 && <div className="flex justify-between text-blk-leaf"><dt>Promo code</dt><dd className="font-bold" data-testid="cart-discount">−{money(discount)}</dd></div>}
        {showShipping && (
          <div className="flex justify-between">
            <dt className="text-blk-ink/70">Delivery</dt>
            <dd className="font-bold" data-testid="cart-shipping">{hasShipping ? (shipping ? money(shipping) : <span className="text-blk-leaf">Free</span>) : <span className="text-blk-ink/70 font-semibold">At checkout</span>}</dd>
          </div>
        )}
        <div className="mt-1 flex items-baseline justify-between border-t-2 border-blk-ink pt-3">
          <dt className="text-[16px] font-black">Total</dt>
          <dd key={Number(cart.total)} className="kc-shout text-[32px] leading-none motion-safe:animate-kc-pop small:text-[36px]" data-testid="cart-total">{money(Number(cart.total))}</dd>
        </div>
      </dl>
      {priceSavings + discount > 0 && (
        <p className="rounded-full bg-blk-lime px-3 py-1.5 text-center text-[14px] font-black motion-safe:animate-kc-fade-up">You save {money(priceSavings + discount)} on this order</p>
      )}
    </div>
  )
}
