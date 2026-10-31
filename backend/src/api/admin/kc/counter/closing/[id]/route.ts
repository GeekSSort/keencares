import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { record, tk } from "../../../../../../lib/activity"
import { editLastClosing } from "../../../../../../lib/cashup"
import { kc } from "../../../../../../lib/kc-service"
import { roleOf } from "../../../../../../lib/roles"
import { CashClosingEditBodyType } from "../../validators"

/** POST /admin/kc/counter/closing/:id — correct the most recent closing. Owner only. */
export async function POST(req: AuthenticatedMedusaRequest<CashClosingEditBodyType>, res: MedusaResponse) {
  if ((await roleOf(req.scope, req.auth_context?.actor_id || "")) === "cashier") return res.status(403).json({ type: "not_allowed", message: "Only the owner can correct a closing." })
  const before = await kc(req.scope).retrieveCashClosing(req.params.id)
  const closing = await editLastClosing(req.scope, req.params.id, req.validatedBody)
  await record(req, "closing.edit", "Cash closing corrected", `Counted ${tk(Number(before.counted))} → ${tk(Number(closing.counted))}; left in the drawer ${tk(Number(before.carried))} → ${tk(Number(closing.carried))}`)
  res.json({ closing })
}
