import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { normalizeBdPhone } from "./phone"
const pg = (c: MedusaContainer) => c.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any

export type Summary = { average: number; count: number; histogram: Record<1 | 2 | 3 | 4 | 5, number>; photos: number }

/** Rating summaries for many products in one query (published reviews only). */
export async function summaries(container: MedusaContainer, productIds: string[]) {
  const out: Record<string, Summary> = {}
  if (!productIds.length) return out
  const rows = await pg(container)("kc_review")
    .select("product_id", "rating")
    .count("* as n")
    .sum({ photos: pg(container).raw("case when jsonb_array_length(coalesce(images,'[]'::jsonb)) > 0 then 1 else 0 end") })
    .whereIn("product_id", productIds)
    .andWhere({ status: "published" })
    .whereNull("deleted_at")
    .groupBy("product_id", "rating")
  for (const r of rows) {
    const s = (out[r.product_id] ??= { average: 0, count: 0, histogram: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }, photos: 0 })
    const n = Number(r.n)
    s.histogram[Math.min(5, Math.max(1, Math.round(r.rating))) as 1] += n
    s.count += n
    s.average += n * Number(r.rating)
    s.photos += Number(r.photos) || 0
  }
  for (const s of Object.values(out)) s.average = s.count ? Math.round((s.average / s.count) * 10) / 10 : 0
  return out
}

/** The order (if any) where this phone number bought this product. */
export async function purchaseByPhone(container: MedusaContainer, phone: string, productId: string) {
  const p = normalizeBdPhone(phone)
  if (!p) return null
  const variants = [p, "+88" + p, "88" + p, "+880" + p.slice(1)]
  const row = await pg(container)("order as o")
    .join("order_address as a", "a.id", "o.shipping_address_id")
    .join("order_item as oi", "oi.order_id", "o.id")
    .join("order_line_item as li", "li.id", "oi.item_id")
    .whereIn("a.phone", variants)
    .andWhere("li.product_id", productId)
    .andWhereNot("o.status", "canceled")
    .whereNull("o.deleted_at")
    .select("o.id", "o.customer_id")
    .first()
  return row ? { order_id: row.id as string, customer_id: row.customer_id as string | null } : null
}

/** Products most often in the same orders as this one, plus how many orders included it. */
export async function boughtTogether(container: MedusaContainer, productId: string, limit = 6) {
  const db = pg(container)
  const together = await db
    .raw(
      `select li2.product_id, count(distinct oi2.order_id)::int as n
         from order_line_item li
         join order_item oi on oi.item_id = li.id
         join "order" o on o.id = oi.order_id and oi.version = o.version and o.status <> 'canceled' and o.deleted_at is null
         join order_item oi2 on oi2.order_id = oi.order_id and oi2.version = o.version
         join order_line_item li2 on li2.id = oi2.item_id
        where li.product_id = ? and li2.product_id is not null and li2.product_id <> ?
        group by li2.product_id order by n desc limit ?`,
      [productId, productId, limit]
    )
    .then((r: any) => r.rows as { product_id: string; n: number }[])
  const sold = await db
    .raw(
      `select coalesce(sum(oi.quantity),0)::int as n from order_line_item li
         join order_item oi on oi.item_id = li.id
         join "order" o on o.id = oi.order_id and oi.version = o.version and o.status <> 'canceled' and o.deleted_at is null
        where li.product_id = ?`,
      [productId]
    )
    .then((r: any) => Number(r.rows[0]?.n) || 0)
  return { product_ids: together.map((t) => t.product_id), sold }
}

export const publicReview = (r: any) => ({
  id: r.id,
  name: r.name,
  rating: r.rating,
  title: r.title,
  body: r.body,
  images: r.images || [],
  helpful: r.helpful || 0,
  verified: r.verified,
  reply: r.reply,
  created_at: r.created_at,
})

// TEMPORARY compatibility, delete when sirajul/colour-coded-report has landed: lib/report.ts belongs to that unmerged branch
// and still imports kc from here. Point it at ./kc-service, then remove this line.
export { kc } from "./kc-service"
