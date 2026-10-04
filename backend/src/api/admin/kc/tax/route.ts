import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { record } from "../../../../lib/activity"
import { getTax, saveTax, TaxSettings } from "../../../../lib/tax"
import { taxReport } from "../../../../lib/tax-report"
import { TaxBodyType } from "./validators"

/** GET /admin/kc/tax — the shop's tax settings and what is owed for this month and last. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json({ settings: await getTax(req.scope), report: await taxReport(req.scope) })
}

/** POST /admin/kc/tax — change the tax settings; takes effect on the next cart and sale. */
export async function POST(req: MedusaRequest<TaxBodyType>, res: MedusaResponse) {
  const words = (t: TaxSettings) => (t.on ? `${t.name} ${t.rate}% ${t.included ? "inside the prices" : "added on top"}` : "no tax")
  const before = await getTax(req.scope)
  const settings = await saveTax(req.scope, req.validatedBody as any)
  await record(req, "tax.change", "Tax settings changed", `${words(before)} → ${words(settings)}`)
  res.json({ settings })
}
