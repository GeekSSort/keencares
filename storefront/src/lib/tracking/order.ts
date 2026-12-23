import { divisionOf, isInsideDhaka } from "../util/bd-districts.ts"
import { AFFILIATION, CURRENCY, purchaseEventId, round2, transactionId, type Events, type PaymentType } from "./events.ts"
import { lineItems } from "./item.ts"
import { adMatch } from "./match.ts"

/**
 * The purchase event for a placed order (plan 8.4), worked out on the order-placed page's server. The backend sends Meta the same
 * Purchase from the order itself (backend/src/lib/ad-events.ts) with the same event id and value, so Meta keeps one.
 * value = what the products cost after discounts, without delivery. Pure, checked by order.check.mts.
 */
type Order = {
  display_id?: number | string | null
  total?: number | null
  shipping_total?: number | null
  discount_total?: number | null
  customer_id?: string | null
  email?: string | null
  items?: any[] | null
  shipping_address?: { first_name?: string | null; last_name?: string | null; phone?: string | null; city?: string | null } | null
  payment_collections?: { payments?: { provider_id?: string | null }[] | null }[] | null
}

export const paymentType = (provider?: string | null): PaymentType => (provider?.includes("bkash") ? "bkash" : provider?.includes("sslcommerz") ? "card" : "cod")

export function purchasePayload(o: Order): { eventId: string; payload: Events["purchase"] } {
  const items = lineItems(o.items)
  const shipping = round2(Number(o.shipping_total) || 0)
  const value = round2(Math.max(0, (Number(o.total) || 0) - shipping))
  const a = o.shipping_address || {}
  const district = a.city || ""
  const provider = (o.payment_collections || []).flatMap((p) => p.payments || [])[0]?.provider_id
  // the codes used, read from the lines' discounts (the till's own COUNTER never reaches this page)
  const coupon = [...new Set((o.items || []).flatMap((i) => (i.adjustments || []).map((a: { code?: string | null }) => a.code)).filter(Boolean))].join(",")
  return {
    eventId: purchaseEventId(o.display_id ?? ""),
    payload: {
      ecommerce: {
        transaction_id: transactionId(o.display_id ?? ""),
        affiliation: AFFILIATION,
        currency: CURRENCY,
        value,
        tax: 0,
        shipping,
        ...(coupon ? { coupon } : {}),
        ...(Number(o.discount_total) > 0 ? { discount: round2(Number(o.discount_total)) } : {}),
        payment_type: paymentType(provider),
        shipping_tier: shipping === 0 ? "free" : isInsideDhaka(district) ? "inside_dhaka" : "outside_dhaka",
        items,
      },
      user_data: adMatch({ phone: a.phone, email: o.email, name: [a.first_name, a.last_name].filter(Boolean).join(" "), district, division: divisionOf(district), customerId: o.customer_id }),
    },
  }
}
