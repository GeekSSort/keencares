import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { listStock } from "../../../../lib/counter-stock"

/** GET /admin/kc/stock?q=&status=in|low|out|uncounted&category=<id>&missing=cost|barcode|expiry|page|google&website=hidden|shown&offset=&limit= — products with their shelf counts. Counts are saved with POST /admin/kc/counter/stock. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const q = req.query as Record<string, string | undefined>
  res.json(await listStock(req.scope, { q: q.q, status: q.status, category: q.category, missing: q.missing, website: q.website, offset: Number(q.offset) || 0, limit: Number(q.limit) || 50 }))
}
