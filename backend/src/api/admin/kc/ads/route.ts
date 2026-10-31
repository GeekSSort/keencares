import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { loadAds } from "../../../../lib/ads"

/** GET /admin/kc/ads?days=7|30|90 — which ads brought which orders, and what they returned for the money spent. Owner only. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const days = [7, 30, 90].includes(Number(req.query.days)) ? Number(req.query.days) : 30
  res.json(await loadAds(req.scope, days))
}
