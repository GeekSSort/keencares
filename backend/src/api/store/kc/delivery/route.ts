import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { liveDelivery } from "../../../../lib/delivery-settings"

/**
 * GET /store/kc/delivery: the delivery charges the checkout applies and the order amount from which delivery is free (whole taka,
 * 0 = no free delivery). Nothing private. The storefront reads it about once a minute.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json({ delivery: await liveDelivery(req.scope) })
}
