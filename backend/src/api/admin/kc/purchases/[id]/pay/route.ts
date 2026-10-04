import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { payPurchase } from "../../../../../../lib/purchases"
import { PurchasePayBodyType } from "../../validators"

/** POST /admin/kc/purchases/:id/pay { amount } — money paid to the supplier against this purchase. */
export async function POST(req: MedusaRequest<PurchasePayBodyType>, res: MedusaResponse) {
  res.json({ purchase: await payPurchase(req.scope, req.params.id, req.validatedBody.amount) })
}
