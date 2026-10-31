import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { kc } from "../../../../lib/kc-service"

/** GET /admin/kc/reviews?status=pending|published|hidden&rating=1..5&q=&limit=&offset= */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const q = req.query as Record<string, string>
  const filters: Record<string, any> = {}
  if (q.status && q.status !== "all") filters.status = q.status
  if (q.product_id) filters.product_id = q.product_id
  if (Number(q.rating) >= 1 && Number(q.rating) <= 5) filters.rating = Number(q.rating)
  if (q.q) filters.$or = [{ name: { $ilike: `%${q.q}%` } }, { body: { $ilike: `%${q.q}%` } }]
  const [reviews, count] = await kc(req.scope).listAndCountReviews(filters, {
    order: { created_at: "DESC" },
    take: Math.min(Number(q.limit) || 20, 100),
    skip: Number(q.offset) || 0,
  })
  const ids = [...new Set(reviews.map((r: any) => r.product_id))]
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data: products } = ids.length
    ? await query.graph({ entity: "product", fields: ["id", "title", "handle", "thumbnail"], filters: { id: ids } })
    : { data: [] as any[] }
  const byId = Object.fromEntries(products.map((p: any) => [p.id, p]))
  res.json({
    reviews: reviews.map((r: any) => ({ ...r, product: byId[r.product_id] || null })),
    count,
    pending_count: (await kc(req.scope).listAndCountReviews({ status: "pending" }, { take: 1 }))[1],
  })
}
