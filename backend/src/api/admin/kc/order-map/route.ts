import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { loadOrderMap, MAP_DAYS } from "../../../../lib/order-map"

/** GET /admin/kc/order-map?days=7|30|90|365&category=<top-level category id> — website orders by district and Dhaka thana. Owner only. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const asked = Number(req.query.days)
  const days = (MAP_DAYS as readonly number[]).includes(asked) ? asked : 30
  const category = typeof req.query.category === "string" && /^pcat_[A-Za-z0-9]+$/.test(req.query.category) ? req.query.category : null
  res.json(await loadOrderMap(req.scope, days, category))
}
