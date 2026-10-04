import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { setStock } from "../../../../../lib/counter"
import { StockBodyType } from "../validators"

/** POST /admin/kc/counter/stock { variant_id, quantity } — the shelf count for one product; turns stock tracking on for it. */
export async function POST(req: MedusaRequest<StockBodyType>, res: MedusaResponse) {
  await setStock(req.scope, req.validatedBody.variant_id, req.validatedBody.quantity)
  res.json({ ok: true })
}
