import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { linkBarcode } from "../../../../../lib/counter-stock"
import { BarcodeBodyType } from "../validators"

/** POST /admin/kc/counter/barcode { variant_id, barcode } — remember the barcode on a product's pack. */
export async function POST(req: MedusaRequest<BarcodeBodyType>, res: MedusaResponse) {
  await linkBarcode(req.scope, req.validatedBody.variant_id, req.validatedBody.barcode)
  res.json({ ok: true })
}
