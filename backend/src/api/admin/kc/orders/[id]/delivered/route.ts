import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { record } from "../../../../../../lib/activity"
import { SMS } from "../../../../../../lib/bd"
import { applyCourierStatus } from "../../../../../../lib/courier-sync"
import { emailOrder } from "../../../../../../lib/emails"
import { getOrder, markDelivered, orderPhone, setOrderMeta, shipWholeOrder } from "../../../../../../lib/orders"
import { sendSms } from "../../../../../../lib/sms"

/**
 * POST /admin/kc/orders/:id/delivered — mark the order delivered by hand, for when the courier's
 * status never arrives or the parcel was booked in the courier's own panel instead of through the
 * API. The staff may say which courier it was and the tracking number; the bookkeeping is the same
 * as a courier-reported delivery either way: fulfillment delivered, COD cash captured, thank-you
 * SMS and e-mail, loyalty points awarded.
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const body = (req.body || {}) as { courier?: string; tracking?: string }
  const courier = (body.courier || "").trim().slice(0, 40)
  const tracking = (body.tracking || "").trim().slice(0, 40)

  const order = await getOrder(req.scope, req.params.id)
  if (!order) return res.status(404).json({ message: "Order not found" })
  if (order.status === "canceled" || order.metadata?.kc_confirmation === "cancelled") return res.status(400).json({ message: "Order is cancelled" })
  const info = order.metadata?.kc_courier
  if (info?.status === "delivered") return res.status(400).json({ message: "Order is already delivered" })

  if (info) {
    // a parcel was booked: fold in any hand-entered corrections, then take the courier-report path
    if (courier || tracking) {
      await setOrderMeta(req.scope, order, {
        kc_courier: { ...info, ...(courier ? { name: courier } : {}), ...(tracking ? { tracking_code: tracking, consignment_id: tracking } : {}) },
      })
    }
    await applyCourierStatus(req.scope, order, "delivered", "reported by hand (courier did not update)")
  } else {
    // never booked through the API: record the hand-over as the courier record itself
    const name = ["steadfast", "pathao"].includes(courier) ? courier : courier || "manual"
    if (tracking && !(order.fulfillments || []).length) {
      // booked by hand in the courier's panel: the parcel still needs its fulfillment, with the number on it
      await shipWholeOrder(req.scope, order, { tracking_number: tracking })
    }
    const now = new Date().toISOString()
    await setOrderMeta(req.scope, (await getOrder(req.scope, order.id))!, {
      kc_courier: { name, consignment_id: tracking || null, tracking_code: tracking || null, status: "delivered", courier_status: "delivered by hand", booked_at: now, delivered_at: now },
    })
    await markDelivered(req.scope, (await getOrder(req.scope, order.id))!)
    await sendSms(req.scope, orderPhone(order), SMS.delivered(order.display_id), "order-delivered")
    await emailOrder(req.scope, order.id, "delivered")
  }
  await record(req, "sale.delivered", `Order KC-${order.display_id} marked delivered by hand`, `${courier || "no courier given"}${tracking ? ` · tracking ${tracking}` : ""} — cash, SMS and loyalty points recorded as delivered`)
  res.json({ ok: true })
}
