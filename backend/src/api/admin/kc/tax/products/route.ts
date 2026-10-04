import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { productTitle, record } from "../../../../../lib/activity"
import { listProductTax, setProductTax } from "../../../../../lib/tax"
import { ProductTaxBodyType } from "../validators"

/** GET /admin/kc/tax/products — products taxed at their own rate. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json({ products: await listProductTax(req.scope) })
}

/** POST /admin/kc/tax/products { product_id, rate } — give one product its own rate (0 = no tax, null = the shop's rate). */
export async function POST(req: MedusaRequest<ProductTaxBodyType>, res: MedusaResponse) {
  await setProductTax(req.scope, req.validatedBody.product_id, req.validatedBody.rate)
  await record(req, "tax.product", (await productTitle(req.scope, req.validatedBody.product_id)).title, req.validatedBody.rate === null ? "Back on the shop's tax rate" : `Own tax rate set to ${req.validatedBody.rate}%`)
  res.json({ ok: true })
}
