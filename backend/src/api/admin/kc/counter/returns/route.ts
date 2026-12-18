import type { AuthenticatedMedusaRequest, MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { record, tk } from "../../../../../lib/activity"
import { findReturnOrder, returnAtCounter } from "../../../../../lib/counter-returns"
import { salesOfPhone } from "../../../../../lib/counter-sale"
import { CounterReturnBodyType } from "../validators"

/**
 * GET /admin/kc/counter/returns?code=KC209  the order a scanned receipt belongs to, and what can still come back
 * GET /admin/kc/counter/returns?phone=01…   that number's latest sales, for a customer without the receipt
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  if (req.query.phone) return res.json(await salesOfPhone(req.scope, String(req.query.phone)))
  res.json(await findReturnOrder(req.scope, String(req.query.code || "")))
}

/** POST /admin/kc/counter/returns — take items back, restock them and record the refund. */
export async function POST(req: AuthenticatedMedusaRequest<CounterReturnBodyType>, res: MedusaResponse) {
  const r = await returnAtCounter(req.scope, req.validatedBody, req.auth_context?.actor_id)
  await record(req, "sale.return", `Return on KC-${r.display_id}`, `${req.validatedBody.items.reduce((n, i) => n + i.quantity, 0)} piece(s) taken back; ${tk(r.refunded)} given back by ${r.refund_by}${r.damaged ? `; ${r.damaged} damaged, written off` : ""}`)
  res.status(201).json(r)
}
