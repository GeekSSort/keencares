import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { record } from "../../../../lib/activity"
import { getRules, saveRules } from "../../../../lib/shop-rules"
import { RulesBodyType } from "./validators"

/** GET /admin/kc/rules — the shop rules (cashier discount limit, owner's number for the daily SMS). Owner only. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json({ rules: await getRules(req.scope) })
}

export async function POST(req: MedusaRequest<RulesBodyType>, res: MedusaResponse) {
  const before = await getRules(req.scope)
  const rules = await saveRules(req.scope, req.validatedBody)
  const limit = (n: number | null) => (n === null ? "no limit" : `${n}%`)
  await record(req, "rules.change", "Shop rules changed", `Cashier discount ${limit(before.cashier_discount_max)} → ${limit(rules.cashier_discount_max)}; daily SMS to ${rules.owner_phone || "nobody"}`)
  res.json({ rules })
}
