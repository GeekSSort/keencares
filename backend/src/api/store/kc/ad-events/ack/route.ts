import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ackGa4 } from "../../../../../lib/ad-order-events"
import type { AdAckBodyType } from "../validators"

/** POST /store/kc/ad-events/ack {order_id}: the order-placed page sent GA4 its purchase, so the server's 30-minute fallback skips it. */
export async function POST(req: MedusaRequest<AdAckBodyType>, res: MedusaResponse) {
  res.status(204).end()
  await ackGa4(req.scope, req.validatedBody.order_id).catch(() => {})
}
