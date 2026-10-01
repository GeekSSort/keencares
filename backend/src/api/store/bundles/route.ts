import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { liveBundles, priceBundles, regionFor } from "../../../lib/bundles"

/** GET /store/bundles?region_id=&product_id=&handle= */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const q = req.query as Record<string, string>
  const region = await regionFor(req.scope, q.region_id)
  if (!region) return res.json({ bundles: [] })
  const bundles = await priceBundles(req.scope, await liveBundles(req.scope, { product_id: q.product_id, handle: q.handle }), region)
  res.json({ bundles: bundles.filter((b) => b.saving > 0) })
}
