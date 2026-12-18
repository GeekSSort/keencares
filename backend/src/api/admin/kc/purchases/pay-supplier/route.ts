import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { record, tk } from "../../../../../lib/activity"
import { payFromDrawer } from "../../../../../lib/drawer-payouts"
import { onceByKey } from "../../../../../lib/once"
import { paySupplier } from "../../../../../lib/purchases"
import { SupplierPayBodyType } from "../validators"

/** POST /admin/kc/purchases/pay-supplier { supplier, amount, from_drawer? } — money paid to a supplier, taken off their oldest unpaid purchases first. */
export async function POST(req: AuthenticatedMedusaRequest<SupplierPayBodyType>, res: MedusaResponse) {
  const { supplier, amount, from_drawer, request_key } = req.validatedBody
  const { value: r, again } = await onceByKey(request_key, async () => {
    const paid = await paySupplier(req.scope, supplier, amount)
    if (from_drawer) await payFromDrawer(req.scope, { amount, reason: `Paid ${supplier}` }, req.auth_context?.actor_id)
    return paid
  })
  if (!again) await record(req, "supplier.pay", supplier, `Paid ${tk(r.paid)}${from_drawer ? " from the drawer" : ""}; still owed ${tk(r.still_owed)}`)
  res.json(r)
}
