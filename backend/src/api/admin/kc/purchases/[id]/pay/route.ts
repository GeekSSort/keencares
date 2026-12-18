import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { payFromDrawer } from "../../../../../../lib/drawer-payouts"
import { onceByKey } from "../../../../../../lib/once"
import { payPurchase } from "../../../../../../lib/purchases"
import { PurchasePayBodyType } from "../../validators"

/** POST /admin/kc/purchases/:id/pay { amount, from_drawer? } — money paid to the supplier against this purchase. */
export async function POST(req: AuthenticatedMedusaRequest<PurchasePayBodyType>, res: MedusaResponse) {
  const { amount, from_drawer, request_key } = req.validatedBody
  const { value: purchase } = await onceByKey(request_key, async () => {
    const saved = await payPurchase(req.scope, req.params.id, amount)
    if (from_drawer) await payFromDrawer(req.scope, { amount, reason: `Paid ${saved.supplier}`, ref: req.params.id }, req.auth_context?.actor_id)
    return saved
  })
  res.json({ purchase })
}
