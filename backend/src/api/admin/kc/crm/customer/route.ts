import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { customerCard } from "../../../../../lib/crm"

/** GET /admin/kc/crm/customer?phone=01XXXXXXXXX — one customer: spend, shelf, last orders, notes. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json({ customer: await customerCard(req.scope, String(req.query.phone || "")) })
}
