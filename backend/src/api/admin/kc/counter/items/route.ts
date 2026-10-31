import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { findCounterItems, listCounterItems, pricedVariants } from "../../../../../lib/counter-catalogue"

/**
 * GET /admin/kc/counter/items?q=                          a scanned barcode / SKU (exact) or part of a product name
 * GET /admin/kc/counter/items?ids=a,b,c                   those variants, in that order, at today's price and stock (the "Recent" tab)
 * GET /admin/kc/counter/items?category_id=&offset=&limit=  the product grid, one category or all
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const q = req.query as Record<string, string | undefined>
  if (q.ids) {
    const ids = String(q.ids).split(",").filter(Boolean).slice(0, 24)
    const items = await pricedVariants(req.scope, { id: ids }, 24)
    return res.json({ items: ids.flatMap((id) => items.filter((i) => i.variant_id === id)) })
  }
  if (q.q) return res.json(await findCounterItems(req.scope, String(q.q)))
  res.json(await listCounterItems(req.scope, { category_id: q.category_id ? String(q.category_id) : undefined, offset: Number(q.offset) || 0, limit: Number(q.limit) || 40 }))
}
