import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { purchaseFacts } from "../../../../../lib/purchases"

/** GET /admin/kc/purchases/facts?variant_id= — current shelf count and cost price of one product. Owner only (cashiers are refused). */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json(await purchaseFacts(req.scope, String(req.query.variant_id || "")))
}
