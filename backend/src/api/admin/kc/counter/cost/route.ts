import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { record, tk, variantNow } from "../../../../../lib/activity"
import { setCost } from "../../../../../lib/counter-stock"
import { CostBodyType } from "../validators"

/** POST /admin/kc/counter/cost { variant_id, cost } — what one unit cost the shop to buy; null clears it. */
export async function POST(req: MedusaRequest<CostBodyType>, res: MedusaResponse) {
  const before = await variantNow(req.scope, req.validatedBody.variant_id)
  await setCost(req.scope, req.validatedBody.variant_id, req.validatedBody.cost)
  await record(req, "cost.change", before.title, `Cost price ${tk(before.cost)} → ${tk(req.validatedBody.cost)}`)
  res.json({ ok: true })
}
