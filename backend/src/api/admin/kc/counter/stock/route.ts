import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { record, variantNow } from "../../../../../lib/activity"
import { setStock } from "../../../../../lib/counter-stock"
import { StockBodyType } from "../validators"

/** POST /admin/kc/counter/stock { variant_id, quantity } — the shelf count for one product; turns stock tracking on for it. */
export async function POST(req: MedusaRequest<StockBodyType>, res: MedusaResponse) {
  const before = await variantNow(req.scope, req.validatedBody.variant_id)
  await setStock(req.scope, req.validatedBody.variant_id, req.validatedBody.quantity)
  await record(req, "stock.change", before.title, `Quantity ${before.stocked === null ? "not counted" : before.stocked} → ${req.validatedBody.quantity}`)
  res.json({ ok: true })
}
