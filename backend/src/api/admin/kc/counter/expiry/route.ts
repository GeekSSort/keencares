import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { productTitle, record } from "../../../../../lib/activity"
import { setExpiry } from "../../../../../lib/counter-stock"
import { ExpiryBodyType } from "../validators"

/** POST /admin/kc/counter/expiry { product_id, expiry } — the expiry month printed on the pack. Owner only. */
export async function POST(req: MedusaRequest<ExpiryBodyType>, res: MedusaResponse) {
  const before = await productTitle(req.scope, req.validatedBody.product_id)
  await setExpiry(req.scope, req.validatedBody.product_id, req.validatedBody.expiry)
  await record(req, "expiry.change", before.title, `Expiry ${before.expiry || "none"} → ${req.validatedBody.expiry || "none"}`)
  res.json({ ok: true })
}
