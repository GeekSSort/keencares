import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { getTax } from "../../../../../lib/tax"
import { renderPrint, sampleReceiptOrder } from "../../../../../lib/print"
import { normalizeReceipt, parseFit } from "../../../../../lib/receipt-settings"
import { ReceiptBodyType } from "../validators"

/** POST /admin/kc/receipt/preview: a made-up sale printed with the settings being typed (nothing is saved), for the live preview. */
export async function POST(req: MedusaRequest<ReceiptBodyType>, res: MedusaResponse) {
  const order = { ...sampleReceiptOrder(), kc_tax: await getTax(req.scope) }
  res.setHeader("Content-Type", "text/html; charset=utf-8")
  res.setHeader("Cache-Control", "no-store")
  res.send(renderPrint("receipt", [order], { receipt: normalizeReceipt(req.validatedBody), fit: parseFit({}), preview: true }))
}
