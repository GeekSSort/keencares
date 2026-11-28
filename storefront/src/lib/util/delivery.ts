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
