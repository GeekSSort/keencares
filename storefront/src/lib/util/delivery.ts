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
