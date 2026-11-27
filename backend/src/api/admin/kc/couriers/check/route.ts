import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { testCourier } from "../../../../../lib/couriers"
import { CourierTestBodyType } from "../validators"

/** POST /admin/kc/couriers/check — one harmless signed-in call with the keys in force; ok or the courier's message. */
export async function POST(req: MedusaRequest<CourierTestBodyType>, res: MedusaResponse) {
  try {
    res.json({ ok: true, ...(await testCourier(req.scope, req.validatedBody.courier)) })
  } catch (e: any) {
    res.json({ ok: false, message: e.message || "Could not reach the courier" })
  }
}
