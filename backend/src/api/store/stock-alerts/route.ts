import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { normalizeBdPhone } from "../../../lib/phone"
import { kc } from "../../../lib/kc-service"
import { StockAlertBodyType } from "../reviews/validators"

/** "SMS me when it's back" */
export async function POST(req: MedusaRequest<StockAlertBodyType>, res: MedusaResponse) {
  const b = req.validatedBody
  const phone = normalizeBdPhone(b.phone)
  if (!phone) return res.status(400).json({ message: "Please enter a valid mobile number" })
  const service = kc(req.scope)
  const existing = await service.listStockAlerts({ product_id: b.product_id, phone, notified_at: null }, { take: 1 })
  if (!existing.length) {
    await service.createStockAlerts({ product_id: b.product_id, variant_id: b.variant_id || null, phone })
  }
  res.json({ ok: true })
}
