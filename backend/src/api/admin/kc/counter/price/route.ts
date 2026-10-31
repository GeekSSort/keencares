import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { record, tk, variantNow } from "../../../../../lib/activity"
import { setOldPrice, setPrice } from "../../../../../lib/counter-stock"
import { PriceBodyType } from "../validators"

/** POST /admin/kc/counter/price { variant_id, price | was } — the selling price, or the old crossed-out price. Owner only. */
export async function POST(req: MedusaRequest<PriceBodyType>, res: MedusaResponse) {
  const { variant_id, price, was } = req.validatedBody
  const before = await variantNow(req.scope, variant_id)
  if (price !== undefined) await setPrice(req.scope, variant_id, price)
  else await setOldPrice(req.scope, variant_id, was!)
  await record(req, "price.change", before.title, price !== undefined ? `Selling price changed to ${tk(price)}` : `Old (crossed-out) price changed to ${tk(was)}`)
  res.json({ ok: true })
}
