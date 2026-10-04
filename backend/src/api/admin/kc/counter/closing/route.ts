import type { AuthenticatedMedusaRequest, MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { cashHistory, cashState, closeCash } from "../../../../../lib/cashup"
import { CashClosingBodyType } from "../validators"

/** GET /admin/kc/counter/closing — what the drawer should hold now, and the last closings. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json({ ...(await cashState(req.scope)), history: await cashHistory(req.scope) })
}

/** POST /admin/kc/counter/closing — save a count of the drawer. */
export async function POST(req: AuthenticatedMedusaRequest<CashClosingBodyType>, res: MedusaResponse) {
  res.status(201).json({ closing: await closeCash(req.scope, req.validatedBody, req.auth_context?.actor_id) })
}
