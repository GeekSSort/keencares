import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { record, tk } from "../../../../../lib/activity"
import { paySupplier } from "../../../../../lib/purchases"
import { SupplierPayBodyType } from "../validators"

/** POST /admin/kc/purchases/pay-supplier { supplier, amount } — money paid to a supplier, taken off their oldest unpaid purchases first. */
export async function POST(req: MedusaRequest<SupplierPayBodyType>, res: MedusaResponse) {
  const r = await paySupplier(req.scope, req.validatedBody.supplier, req.validatedBody.amount)
  await record(req, "supplier.pay", req.validatedBody.supplier, `Paid ${tk(r.paid)}; still owed ${tk(r.still_owed)}`)
  res.json(r)
}
