import type { Product } from './api'

/** One product standing on the customer's shelf. `daysLeft` is null when the product does not say how long a pack lasts. */
export type ShelfItem = { product: Product; daysLeft: number | null; boughtAt: string; quantity: number }

const DAY = 86_400_000
/** Once a pack ran out this long ago it leaves the shelf: the customer has moved on. */
const GONE_AFTER = 45

/**
 * What stands on the shelf: every product the customer ordered, counted down from the newest order that had it.
 * A pack lasts `metadata.kc_refill_days` days (set on the product in the admin); two packs last twice as long.
 * Soonest to run out first; products with no "lasts about" last.
 * ponytail: counts from the order date, not the delivery date; a day or two generous inside Dhaka.
 */
export function shelfFrom(orders: any[], products: Product[], now = Date.now()): ShelfItem[] {
  const byId = new Map(products.map((p) => [p.id, p]))
  const seen = new Map<string, ShelfItem>()
  const newestFirst = [...orders].filter((o) => o.status !== 'canceled').sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at))
  for (const o of newestFirst) for (const i of o.items || []) {
    const product = byId.get(i.product_id)
    if (!product || seen.has(product.id)) continue
    const lasts = Number(product.metadata?.kc_refill_days)
    const quantity = Number(i.quantity) || 1
    const daysLeft = lasts > 0 ? Math.max(0, Math.ceil(lasts * quantity - (now - +new Date(o.created_at)) / DAY)) : null
    if (lasts > 0 && (now - +new Date(o.created_at)) / DAY > lasts * quantity + GONE_AFTER) continue
    seen.set(product.id, { product, daysLeft, boughtAt: o.created_at, quantity })
  }
  return [...seen.values()].sort((a, b) => (a.daysLeft ?? Infinity) - (b.daysLeft ?? Infinity))
}

/** At or under this many days, a product counts as running low. */
export const LOW_DAYS = 14

// A self-check that runs once in development: the countdown is the one piece of logic this screen rests on.
if (__DEV__) {
  const day = (n: number) => new Date(Date.UTC(2026, 9, 5) - n * DAY).toISOString()
  const p = (id: string, days?: number) => ({ id, title: id, handle: id, thumbnail: null, description: null, metadata: days ? { kc_refill_days: days } : {} }) as Product
  const got = shelfFrom(
    [
      { status: 'completed', created_at: day(111), items: [{ product_id: 'd3', quantity: 1 }, { product_id: 'old', quantity: 1 }] },
      { status: 'completed', created_at: day(10), items: [{ product_id: 'hsn', quantity: 2 }, { product_id: 'plain', quantity: 1 }] },
      { status: 'canceled', created_at: day(1), items: [{ product_id: 'd3', quantity: 1 }] },
    ],
    [p('d3', 120), p('hsn', 30), p('plain'), p('old', 30)],
    Date.UTC(2026, 9, 5)
  )
  const want = [['d3', 9], ['hsn', 50], ['plain', null]]
  console.assert(JSON.stringify(got.map((s) => [s.product.id, s.daysLeft])) === JSON.stringify(want), '[shelf] countdown is wrong', got)
}
