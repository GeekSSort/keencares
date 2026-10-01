import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { env } from "../../../lib/bd"
import { applyCourierStatus } from "../../../lib/courier-sync"
import { mapSteadfast } from "../../../lib/couriers"
import { getOrder } from "../../../lib/orders"

/**
 * Steadfast "delivery status" webhook. In the Steadfast portal set the callback URL to
 *   https://api.YOURDOMAIN/hooks/steadfast   and the auth token to STEADFAST_WEBHOOK_TOKEN.
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const token = env("STEADFAST_WEBHOOK_TOKEN")
  const auth = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "")
  if (!token || auth !== token) return res.status(401).json({ status: "error", message: "unauthorized" })

  const b = (req.body || {}) as Record<string, any>
  if (b.notification_type && b.notification_type !== "delivery_status") return res.json({ status: "success" })
  const cid = String(b.consignment_id || "")
  const raw = String(b.status || b.delivery_status || "")
  if (!cid || !raw) return res.status(400).json({ status: "error", message: "missing consignment_id/status" })

  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "order",
    fields: ["id", "metadata"],
    filters: { created_at: { $gte: new Date(Date.now() - 1000 * 60 * 60 * 24 * 60) } } as any,
    pagination: { take: 2000 },
  })
  const hit = (data as any[]).find((o) => o.metadata?.kc_courier?.name === "steadfast" && String(o.metadata.kc_courier.consignment_id) === cid)
  if (hit) {
    const order = await getOrder(req.scope, hit.id)
    if (order) await applyCourierStatus(req.scope, order, mapSteadfast(raw), raw)
  }
  res.json({ status: "success", message: "Webhook received successfully." })
}
