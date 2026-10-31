import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { record, tk } from "../../../../../lib/activity"
import { deletePurchase, editPurchase } from "../../../../../lib/purchases"
import { kc } from "../../../../../lib/kc-service"
import { PurchaseEditBodyType } from "../validators"

/** POST /admin/kc/purchases/:id — correct who, when, the invoice number, tax or note. */
export async function POST(req: MedusaRequest<PurchaseEditBodyType>, res: MedusaResponse) {
  const before = await kc(req.scope).retrievePurchase(req.params.id)
  const purchase = await editPurchase(req.scope, req.params.id, req.validatedBody)
  await record(req, "purchase.edit", `Purchase from ${purchase.supplier} corrected`, `${before.supplier}, ${before.bought_on}${before.invoice_no ? `, invoice ${before.invoice_no}` : ""} → ${purchase.supplier}, ${purchase.bought_on}${purchase.invoice_no ? `, invoice ${purchase.invoice_no}` : ""}`)
  res.json({ purchase })
}

/** DELETE /admin/kc/purchases/:id — remove a purchase entered by mistake; its quantities come back off the stock. */
export async function DELETE(req: MedusaRequest, res: MedusaResponse) {
  const before = await kc(req.scope).retrievePurchase(req.params.id)
  const r = await deletePurchase(req.scope, req.params.id)
  await record(req, "purchase.delete", `Purchase from ${before.supplier} deleted`, `${tk(Number(before.total))} on ${before.bought_on}; ${r.pieces} pieces taken back off stock`)
  res.json(r)
}
