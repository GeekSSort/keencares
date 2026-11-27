import { MedusaContainer } from "@medusajs/framework/types"
import { readRows } from "./read-all"
import { Batch, validExpiry } from "./expiry"
import { kc } from "./kc-service"

/**
 * The dated deliveries of every product, from the purchases: variant id -> [{ expiry, quantity, at }].
 * A purchase line with an expiry month is one batch. Together with the shelf count, batchesLeft() (lib/expiry.ts)
 * tells which dates are still on the shelf.
 */
export async function purchaseBatches(container: MedusaContainer) {
  // ponytail: reads every purchase; fine to a few thousand, then keep batches in their own table
  const purchases = await readRows((skip, take) => kc(container).listPurchases({}, { select: ["id", "items", "created_at"], skip, take }))
  const by = new Map<string, (Batch & { at: string })[]>()
  for (const p of purchases) for (const i of ((p.items as unknown) as any[]) || []) {
    if (!validExpiry(i.expiry)) continue
    by.set(i.variant_id, [...(by.get(i.variant_id) || []), { expiry: i.expiry, quantity: Number(i.quantity), at: new Date(p.created_at).toISOString() }])
  }
  return by
}

/** A product's batches that still count: an expiry typed by hand on Inventory replaces every delivery before it. */
export const batchesSince = (batches: (Batch & { at: string })[] | undefined, typedAt: unknown) =>
  (batches || []).filter((b) => typeof typedAt !== "string" || b.at > typedAt)
