import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { applyCourierStatus, recentOrders } from "../../../lib/courier-sync"
import { courierConfig } from "../../../lib/courier-settings"
import { mapSteadfast } from "../../../lib/couriers"
import { getOrder } from "../../../lib/orders"
import { safeEqual } from "../../../lib/safe-equal"

/**
 * Steadfast "delivery status" webhook. In the Steadfast portal set the callback URL to
 *   https://api.YOURDOMAIN/hooks/steadfast   and the auth token to the webhook token on
 *   admin Courier settings (or STEADFAST_WEBHOOK_TOKEN in .env).
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const token = (await courierConfig(req.scope)).steadfast.values.webhook_token
  const auth = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "")
  if (!token || !safeEqual(auth, token)) return res.status(401).json({ status: "error", message: "unauthorized" })

  const b = (req.body || {}) as Record<string, any>
  if (b.notification_type && b.notification_type !== "delivery_status") return res.json({ status: "success" })
  const cid = String(b.consignment_id || "")
  const raw = String(b.status || b.delivery_status || "")
  if (!cid || !raw) return res.status(400).json({ status: "error", message: "missing consignment_id/status" })

  const hit = (await recentOrders(req.scope, 60)).find((o) => o.metadata?.kc_courier?.name === "steadfast" && String(o.metadata.kc_courier.consignment_id) === cid)
  if (hit) {
    const order = await getOrder(req.scope, hit.id)
    const status = mapSteadfast(raw)
    // "unknown" is no news, not "in transit"
    if (order && status) await applyCourierStatus(req.scope, order, status, raw)
  }
  res.json({ status: "success", message: "Webhook received successfully." })
}
