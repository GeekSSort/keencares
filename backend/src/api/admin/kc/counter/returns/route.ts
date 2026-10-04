import type { AuthenticatedMedusaRequest, MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { findReturnOrder, returnAtCounter } from "../../../../../lib/counter"
import { CounterReturnBodyType } from "../validators"

/** GET /admin/kc/counter/returns?code=KC209 — the order a scanned receipt belongs to, and what can still come back. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json(await findReturnOrder(req.scope, String(req.query.code || "")))
}

/** POST /admin/kc/counter/returns — take items back, restock them and record the refund. */
export async function POST(req: AuthenticatedMedusaRequest<CounterReturnBodyType>, res: MedusaResponse) {
  res.status(201).json(await returnAtCounter(req.scope, req.validatedBody, req.auth_context?.actor_id))
}
