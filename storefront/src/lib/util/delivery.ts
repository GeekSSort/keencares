// The delivery charges and the free-delivery amount the shop prints. The shop reads them from the backend, which reads them from what
// the checkout charges (admin: Shop settings > Delivery charge). Pure; checked by delivery.check.mts.

export type DeliveryRules = { insideFee: number; outsideFee: number; freeOver: number }
export type SavedDelivery = Partial<Record<"inside_fee" | "outside_fee" | "free_over", unknown>>

/** A missing or unusable number keeps the one built into the shop. */
export function mergeDelivery(saved: SavedDelivery | null | undefined, base: DeliveryRules): DeliveryRules {
  const pick = (v: unknown, or: number) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : or)
  return {
    insideFee: pick(saved?.inside_fee, base.insideFee),
    outsideFee: pick(saved?.outside_fee, base.outsideFee),
    freeOver: pick(saved?.free_over, base.freeOver),
  }
}

type DeliveryMethod = { shipping_option_id?: string | null; total?: number | string | null }

/** True when the bag's only delivery method is the wanted one (then adding it again is wasted work). */
export function hasOnlyDelivery(methods: DeliveryMethod[] | null | undefined, optionId: string): boolean {
  return !!methods && methods.length === 1 && methods[0].shipping_option_id === optionId
}

/**
 * What the bag will total once the wanted delivery option is on it, worked out in the browser so the number moves the moment a district is
 * chosen instead of a second later, when the server has added the option. Null when it cannot be worked out safely: then the server's total
 * is shown as before. `amount` is the option's charge for this bag (free-delivery rule included).
 *  - the wanted option is already on the bag: the total as it is;
 *  - no delivery method yet: the total plus the charge;
 *  - another method is on it: swap its charge for the new one, only if its own total is known;
 *  - tax is collected: a charge may carry tax, so no guess.
 */
export function estimatedTotal(args: { total: number; taxTotal?: number | null; methods: DeliveryMethod[] | null | undefined; optionId: string | null; amount: number | null }): number | null {
  const { total, taxTotal, methods, optionId, amount } = args
  if (!optionId || amount === null || !Number.isFinite(amount) || !Number.isFinite(total)) return null
  if (hasOnlyDelivery(methods, optionId)) return total
  if (Number(taxTotal || 0) > 0) return null
  if (!methods || methods.length === 0) return total + amount
  if (methods.length > 1) return null
  const now = Number(methods[0].total)
  return Number.isFinite(now) ? total - now + amount : null
}

type BagForFree = { item_total?: number | string | null; items?: { unit_price?: number | string | null; quantity?: number | string | null }[] | null } | null | undefined

/**
 * What the free-delivery rule looks at: the checkout's "free" price has the rule `item_total >= free_over` (backend
 * `lib/delivery-settings.ts`), so this is the bag's `item_total` (after promo codes). A cart read without totals falls back to the shelf
 * prices times the quantities. The drawer, the Bag page and the checkout all use it, so they say the same thing (usability audit F-09).
 */
export function freeDeliveryBase(cart: BagForFree): number {
  const total = Number(cart?.item_total)
  if (cart?.item_total != null && Number.isFinite(total)) return total
  return (cart?.items || []).reduce((s, i) => s + Number(i.unit_price || 0) * Number(i.quantity || 0), 0)
}

/** True when this bag already gets free delivery wherever it goes: every place that prints the charge then says "Free". */
export function deliveryIsFree(cart: BagForFree, freeOver: number): boolean {
  return freeOver > 0 && !!cart?.items?.length && freeDeliveryBase(cart) >= freeOver
}
