import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { dashboard } from "../../../../lib/dashboard"

/** GET /admin/kc/dashboard — the numbers behind the admin Dashboard page. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json(await dashboard(req.scope))
}
