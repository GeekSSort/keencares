import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { findCounterItems, listCounterItems } from "../../../../../lib/counter"

/**
 * GET /admin/kc/counter/items?q=                          a scanned barcode / SKU (exact) or part of a product name
 * GET /admin/kc/counter/items?category_id=&offset=&limit=  the product grid, one category or all
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const q = req.query as Record<string, string | undefined>
  if (q.q) return res.json(await findCounterItems(req.scope, String(q.q)))
  res.json(await listCounterItems(req.scope, { category_id: q.category_id ? String(q.category_id) : undefined, offset: Number(q.offset) || 0, limit: Number(q.limit) || 40 }))
}
