import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { record } from "../../../../../lib/activity"
import { setCategoryTax } from "../../../../../lib/tax"
import { CategoryTaxBodyType } from "../validators"

/** POST /admin/kc/tax/category { category_id, rate } — one rate for every product in a category (null = back to the shop's rate). */
export async function POST(req: MedusaRequest<CategoryTaxBodyType>, res: MedusaResponse) {
  const r = await setCategoryTax(req.scope, req.validatedBody.category_id, req.validatedBody.rate)
  await record(req, "tax.category", "Tax rate for a whole category", `${r.products} products ${req.validatedBody.rate === null ? "put back on the shop's rate" : `set to ${req.validatedBody.rate}%`}`)
  res.json(r)
}
