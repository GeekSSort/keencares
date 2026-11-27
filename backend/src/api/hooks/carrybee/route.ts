import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { CARRYBEE_HEADER, CARRYBEE_SECRET_HEADERS, carrybeeReply, carrybeeSigned, mapCarrybee } from "../../../lib/carrybee"
import { applyCourierStatus, recentOrders } from "../../../lib/courier-sync"
import { courierConfig } from "../../../lib/courier-settings"
import { getOrder } from "../../../lib/orders"

/**
 * CarryBee webhook. In the CarryBee merchant panel (Developer > Webhook Integration) set the address to
 *   https://api.YOURDOMAIN/hooks/carrybee
 * and the "Webhook Secret" to the password on admin Courier settings (or CARRYBEE_WEBHOOK_SECRET). CarryBee wants 202 and its header back,
 * both for the registration call ({"event":"webhook.integration"}) and for every status after it.
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const { webhook_secret, webhook_reply } = (await courierConfig(req.scope)).carrybee.values
  const b = (req.body || {}) as Record<string, any>
  const event = String(b.event || "")
  const holds = (value: string) => CARRYBEE_SECRET_HEADERS.some((h) => carrybeeSigned(req.headers[h], value))
  // the registration call changes nothing, and CarryBee's pages can be read as sending their own value with it; a status event needs the
  // owner's password, because their value may be the same for every merchant
  if (!holds(webhook_secret) && !(event === "webhook.integration" && holds(webhook_reply))) return res.status(401).json({ status: "error", message: "unauthorized" })
  res.setHeader(CARRYBEE_HEADER, carrybeeReply(webhook_reply, webhook_secret))

  const status = event.startsWith("order.") ? mapCarrybee(event) : null
  const cid = String(b.consignment_id || "")
  if (status && cid) {
    const hit = (await recentOrders(req.scope, 60)).find((o) => o.metadata?.kc_courier?.name === "carrybee" && String(o.metadata.kc_courier.consignment_id) === cid)
    const order = hit && (await getOrder(req.scope, hit.id))
    if (order) await applyCourierStatus(req.scope, order, status, event.slice("order.".length))
  }
  res.status(202).json({ status: "success" })
}
