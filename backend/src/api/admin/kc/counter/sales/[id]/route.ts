import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { record } from "../../../../../../lib/activity"
import { editCounterPayment } from "../../../../../../lib/counter-sale"
import { getOrder } from "../../../../../../lib/orders"
import { roleOf } from "../../../../../../lib/roles"
import { CounterPaymentEditBodyType } from "../../validators"

/** POST /admin/kc/counter/sales/:id — correct how a sale was paid. Owner only: it moves money between the cash and bKash totals. */
export async function POST(req: AuthenticatedMedusaRequest<CounterPaymentEditBodyType>, res: MedusaResponse) {
  if ((await roleOf(req.scope, req.auth_context?.actor_id || "")) === "cashier") return res.status(403).json({ type: "not_allowed", message: "Only the owner can change how a sale was paid." })
  const before = await getOrder(req.scope, req.params.id)
  const r = await editCounterPayment(req.scope, req.params.id, req.validatedBody)
  await record(req, "sale.payment", `Sale KC-${before?.display_id}`, `Paid by ${before?.metadata?.kc_counter_payment} → ${r.payment}`)
  res.json(r)
}
