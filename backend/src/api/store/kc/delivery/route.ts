import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { freeDeliveryOver } from "../../../../lib/delivery-settings"

/** GET /store/kc/delivery: the order amount from which delivery is free (whole taka, 0 = no free delivery). Nothing private. The storefront reads it about once a minute. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json({ delivery: { free_over: await freeDeliveryOver(req.scope) } })
}
