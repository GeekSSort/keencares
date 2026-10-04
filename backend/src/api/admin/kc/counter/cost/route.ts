import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { setCost } from "../../../../../lib/counter"
import { CostBodyType } from "../validators"

/** POST /admin/kc/counter/cost { variant_id, cost } — what one unit cost the shop to buy; null clears it. */
export async function POST(req: MedusaRequest<CostBodyType>, res: MedusaResponse) {
  await setCost(req.scope, req.validatedBody.variant_id, req.validatedBody.cost)
  res.json({ ok: true })
}
