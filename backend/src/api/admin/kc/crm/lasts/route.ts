import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { record } from "../../../../../lib/activity"
import { missingLasts, setLasts } from "../../../../../lib/crm"
import { LastsBodyType } from "../validators"

/** GET /admin/kc/crm/lasts?q= — products with no "lasts about (days)", best sellers first (a search also lists filled ones). */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json(await missingLasts(req.scope, String(req.query.q || "")))
}

/** POST /admin/kc/crm/lasts — how many days one pack of a product lasts. */
export async function POST(req: MedusaRequest<LastsBodyType>, res: MedusaResponse) {
  const r = await setLasts(req.scope, req.validatedBody.product_id, req.validatedBody.days)
  const d = (n: number | null) => (n ? `${n} days` : "not set")
  await record(req, "product.lasts", r.title, `Lasts about ${d(r.before)} → ${d(r.days)}`)
  res.json(r)
}
