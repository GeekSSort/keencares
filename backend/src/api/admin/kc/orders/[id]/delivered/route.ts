import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { record } from "../../../../../../lib/activity"
import { SMS } from "../../../../../../lib/sms-texts"
import { applyCourierStatus } from "../../../../../../lib/courier-sync"
import { emailOrder } from "../../../../../../lib/emails"
import { getOrder, markDelivered, orderPhone, setOrderMeta, shipWholeOrder } from "../../../../../../lib/orders"
import { sendSms } from "../../../../../../lib/sms"
import { canMarkDelivered, withOrderLock } from "../../../../../../lib/order-lifecycle"
import { DeliveredBodyType } from "../../validators"

/**
 * POST /admin/kc/orders/:id/delivered — mark the order delivered by hand, for when the courier's
 * status never arrives or the parcel was booked in the courier's own panel instead of through the
 * API. The staff may say which courier it was and the tracking number; the bookkeeping is the same
 * as a courier-reported delivery either way: fulfillment delivered, COD cash captured, thank-you
 * SMS and e-mail, loyalty points awarded.
 */
export async function POST(req: MedusaRequest<DeliveredBodyType>, res: MedusaResponse) {
  const courier = req.validatedBody.courier || ""
  const tracking = req.validatedBody.tracking || ""

  const order = await getOrder(req.scope, req.params.id)
  if (!order) return res.status(404).json({ message: "Order not found" })
  const can = canMarkDelivered(order)
  if (!can.ok) return res.status(400).json({ message: can.reason })
  const info = order.metadata?.kc_courier

  if (info) {
    // a parcel was booked: the hand-entered corrections (courier, tracking number) are saved in the same locked step that marks it delivered, so
    // they cannot overwrite a status that arrived between the read and the write (a late webhook used to be reverted this way)
    const patch = { ...(courier ? { name: courier } : {}), ...(tracking ? { tracking_code: tracking, consignment_id: tracking } : {}) }
    await applyCourierStatus(req.scope, order, "delivered", "reported by hand (courier did not update)", "staff", patch)
  } else {
    // never booked through the API: record the hand-over as the courier record itself (one change at a time per order, and read again in
    // its turn: two quick presses used to send the thank-you twice)
    const done = await withOrderLock(order.id, async () => {
      const now0 = await getOrder(req.scope, order.id)
      if (!now0 || !canMarkDelivered(now0).ok || now0.metadata?.kc_courier) return false
      const name = ["steadfast", "pathao"].includes(courier) ? courier : courier || "manual"
      if (tracking && !(now0.fulfillments || []).length) {
        // booked by hand in the courier's panel: the parcel still needs its fulfillment, with the number on it
        await shipWholeOrder(req.scope, now0, { tracking_number: tracking })
      }
      const now = new Date().toISOString()
      await setOrderMeta(req.scope, (await getOrder(req.scope, order.id))!, {
        kc_courier: { name, consignment_id: tracking || null, tracking_code: tracking || null, status: "delivered", courier_status: "delivered by hand", booked_at: now, delivered_at: now },
      })
      await markDelivered(req.scope, (await getOrder(req.scope, order.id))!)
      await sendSms(req.scope, orderPhone(order), SMS.delivered(order.display_id), "order-delivered")
      await emailOrder(req.scope, order.id, "delivered")
      return true
    })
    if (!done) return res.status(400).json({ message: "Order is already delivered, booked or cancelled: refresh the page" })
  }
  await record(req, "sale.delivered", `Order KC-${order.display_id} marked delivered by hand`, `${courier || "no courier given"}${tracking ? ` · tracking ${tracking}` : ""} — cash, SMS and loyalty points recorded as delivered`)
  res.json({ ok: true })
}
