/**
 * Which products are selling, for the home page's Trending and Best sellers when nobody has tagged any. A product's score is
 * the pieces sold in the last `days` days (website and counter sales alike); cancelled orders do not count, and neither do
 * unpublished or prescription-only products. `category` narrows it to the products in any of those categories (the menu's "Top selling").
 * Computed by the database and kept for ten minutes, so a busy home page costs one query.
 */
export type PopularQuery = { days: number; limit: number; categories?: string[] }

/** What the request asked for, kept to sane values. */
export function popularParams(q: { days?: unknown; limit?: unknown; category?: unknown }): PopularQuery {
  const n = (v: unknown, fallback: number, min: number, max: number) => {
    const x = Math.round(Number(v))
    return Number.isFinite(x) ? Math.min(max, Math.max(min, x)) : fallback
  }
  const out: PopularQuery = { days: n(q.days, 14, 1, 365), limit: n(q.limit, 24, 1, 60) }
  // category ids, comma separated (a category and its subcategories); anything that is not an id is dropped
  const categories = [q.category].flat().join(",").split(",").filter((id) => /^pcat_[A-Za-z0-9]{1,40}$/.test(id)).slice(0, 20).sort()
  if (categories.length) out.categories = categories
  return out
}

type Db = (table: string) => any
const cache = new Map<string, { at: number; ids: string[] }>()
const TTL = 10 * 60_000

export async function popularProductIds(db: Db & { raw: (sql: string, bindings?: unknown[]) => Promise<{ rows: { product_id: string }[] }> }, q: PopularQuery, now = Date.now()): Promise<string[]> {
  const categories = q.categories ?? []
  const key = `${q.days}:${q.limit}:${categories.join(",")}`
  const hit = cache.get(key)
  if (hit && now - hit.at < TTL) return hit.ids
  const { rows } = await db.raw(
    `select oli.product_id
       from order_item oi
       join order_line_item oli on oli.id = oi.item_id
       join "order" o on o.id = oi.order_id and oi.version = o.version
       join product p on p.id = oli.product_id
      where o.created_at >= now() - (? * interval '1 day')
        and o.canceled_at is null and coalesce(o.metadata->>'kc_confirmation', '') <> 'cancelled'
        and oi.deleted_at is null and oli.deleted_at is null and o.deleted_at is null
        and p.deleted_at is null and p.status = 'published' and coalesce(p.metadata->>'kc_restricted', 'false') <> 'true'${
          categories.length
            ? `
        and exists (select 1 from product_category_product pcp where pcp.product_id = p.id and pcp.product_category_id in (${categories.map(() => "?").join(", ")}))`
            : ""
        }
      group by oli.product_id
      order by sum(oi.quantity) desc, count(distinct oi.order_id) desc, oli.product_id
      limit ?`,
    [q.days, ...categories, q.limit]
  )
  const ids = rows.map((r) => r.product_id).filter(Boolean)
  // the route is public: made-up category ids must not grow the memory for ever
  if (cache.size >= 200) cache.clear()
  cache.set(key, { at: now, ids })
  return ids
}
