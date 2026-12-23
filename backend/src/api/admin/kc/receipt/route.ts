import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { record } from "../../../../lib/activity"
import { getReceiptSettings, receiptChanges, saveReceiptSettings } from "../../../../lib/receipt-settings"
import { ReceiptBodyType } from "./validators"

/** GET /admin/kc/receipt: how the till receipt looks (Shop settings > Receipt). Owner only: not a till route. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json({ receipt: await getReceiptSettings(req.scope) })
}

/** POST /admin/kc/receipt: the whole setting (what is left out takes its standard value). */
export async function POST(req: MedusaRequest<ReceiptBodyType>, res: MedusaResponse) {
  const before = await getReceiptSettings(req.scope)
  const receipt = await saveReceiptSettings(req.scope, req.validatedBody)
  const changes = receiptChanges(before, receipt)
  if (changes.length) await record(req, "receipt.change", "Receipt changed", changes.join("; "))
  res.json({ receipt })
}
