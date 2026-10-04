/**
 * The customer's shelf: every product they ordered, counted down from the newest order that had it.
 * A pack lasts `product.metadata.kc_refill_days` days ("Lasts about" in the admin); two packs last twice as long.
 * The same rule as the app (app/src/lib/shelf.ts): change both together.
 * Checked by shelf.check.mts.
 */
type Order = { status?: string | null; created_at: string | Date; items?: { product_id?: string | null; quantity?: number | null }[] | null }
type Lasting = { id: string; metadata?: Record<string, unknown> | null }
export type ShelfItem<P> = { product: P; daysLeft: number | null; boughtAt: string; quantity: number }

const DAY = 86_400_000
/** Once a pack ran out this long ago it leaves the shelf: the customer has moved on. */
const GONE_AFTER = 45
/** At or under this many days, a product counts as running low. */
export const LOW_DAYS = 14

// ponytail: counts from the order date, not the delivery date; a day or two generous inside Dhaka
export function shelfFrom<P extends Lasting>(orders: Order[], products: P[], now = Date.now()): ShelfItem<P>[] {
  const byId = new Map(products.map((p) => [p.id, p]))
  const seen = new Map<string, ShelfItem<P>>()
  const newestFirst = [...orders].filter((o) => o.status !== "canceled").sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at))
  for (const o of newestFirst) for (const i of o.items || []) {
    const product = i.product_id ? byId.get(i.product_id) : undefined
    if (!product || seen.has(product.id)) continue
    const lasts = Number(product.metadata?.kc_refill_days)
    const quantity = Number(i.quantity) || 1
    const age = (now - +new Date(o.created_at)) / DAY
    if (lasts > 0 && age > lasts * quantity + GONE_AFTER) continue
    seen.set(product.id, { product, daysLeft: lasts > 0 ? Math.max(0, Math.ceil(lasts * quantity - age)) : null, boughtAt: new Date(o.created_at).toISOString(), quantity })
  }
  // soonest to run out first; products with no "lasts about" last
  return [...seen.values()].sort((a, b) => (a.daysLeft ?? Infinity) - (b.daysLeft ?? Infinity))
}
