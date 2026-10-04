import type { AuthenticatedMedusaRequest, MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { counterSummary, sellAtCounter } from "../../../../../lib/counter"
import { CounterSaleBodyType } from "../validators"

/** GET /admin/kc/counter/sales — today's counter sales and totals per payment type. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json(await counterSummary(req.scope))
}

/** POST /admin/kc/counter/sales — ring up a sale. */
export async function POST(req: AuthenticatedMedusaRequest<CounterSaleBodyType>, res: MedusaResponse) {
  res.status(201).json(await sellAtCounter(req.scope, req.validatedBody, req.auth_context?.actor_id))
}
