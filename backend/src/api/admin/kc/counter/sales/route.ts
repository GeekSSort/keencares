import type { AuthenticatedMedusaRequest, MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { record, tk } from "../../../../../lib/activity"
import { counterSummary, sellAtCounter } from "../../../../../lib/counter-sale"
import { roleOf } from "../../../../../lib/roles"
import { getRules } from "../../../../../lib/shop-rules"
import { CounterSaleBodyType } from "../validators"

/** The most this login may take off a sale, as a percent; null = no limit (the owner, or no rule set). */
async function discountLimit(req: MedusaRequest) {
  const userId = (req as any).auth_context?.actor_id
  if (!userId || (await roleOf(req.scope, userId)) !== "cashier") return null
  return (await getRules(req.scope)).cashier_discount_max
}

/** GET /admin/kc/counter/sales — today's counter sales and totals per payment type. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json({ ...(await counterSummary(req.scope)), discount_max: await discountLimit(req) })
}

/** POST /admin/kc/counter/sales — ring up a sale. */
export async function POST(req: AuthenticatedMedusaRequest<CounterSaleBodyType>, res: MedusaResponse) {
  const b = req.validatedBody
  const r = await sellAtCounter(req.scope, b, req.auth_context?.actor_id, { discount_max_percent: await discountLimit(req) })
  // a discount or credit given at the till is the cashier's decision, so the owner can see each one
  if (b.discount) await record(req, "sale.discount", `Sale KC-${r.display_id}`, `Discount of ${tk(b.discount)} given; the sale came to ${tk(r.total)}`)
  if (r.parts.due) await record(req, "sale.credit", `Sale KC-${r.display_id}`, `${tk(r.parts.due)} of ${tk(r.total)} sold on credit to ${b.phone}`)
  res.status(201).json(r)
}
