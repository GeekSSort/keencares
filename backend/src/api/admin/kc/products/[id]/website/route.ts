import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { record } from "../../../../../../lib/activity"
import { clearNoPhotoFlag } from "../../../../../../lib/quick-product"
import { setOnWebsite } from "../../../../../../lib/website"
import { WebsiteBodyType } from "../../validators"

/** POST /admin/kc/products/:id/website {visible} — show or hide a product on the website. Inventory and the till keep it either way. */
export async function POST(req: MedusaRequest<WebsiteBodyType>, res: MedusaResponse) {
  const r = await setOnWebsite(req.scope, req.params.id, req.validatedBody.visible)
  await clearNoPhotoFlag(req.scope, req.params.id) // a choice made by hand now stands
  if (r.changed) await record(req, "product.website", r.title, r.on_website ? "shown on the website again" : "hidden from the website")
  res.json({ on_website: r.on_website })
}
