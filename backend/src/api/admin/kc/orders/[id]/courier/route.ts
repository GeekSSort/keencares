import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { SMS } from "../../../../../../lib/sms-texts"
import { bookParcel, CourierName } from "../../../../../../lib/couriers"
import { codAmount, customerName, fullAddress, getOrder, orderPhone, setOrderMeta, shipWholeOrder } from "../../../../../../lib/orders"
import { sendSms } from "../../../../../../lib/sms"
import { emailOrder } from "../../../../../../lib/emails"
import { CourierBookBodyType } from "../../validators"

const NAMES: Record<CourierName, string> = { steadfast: "Steadfast", pathao: "Pathao" }

/** Book the parcel with a courier, mark the order shipped and text the tracking number. */
export async function POST(req: MedusaRequest<CourierBookBodyType>, res: MedusaResponse) {
  const body = req.validatedBody
  const courier: CourierName = body.courier === "pathao" ? "pathao" : "steadfast" // no courier named = Steadfast, the default
  const order = await getOrder(req.scope, req.params.id)
  if (!order) return res.status(404).json({ message: "Order not found" })
  if (order.status === "canceled") return res.status(400).json({ message: "Order is cancelled" })
  if (order.metadata?.kc_courier) return res.status(400).json({ message: "Parcel already booked" })

  try {
    const items = order.items || []
    const booking = await bookParcel(req.scope, courier, {
      invoice: `KC${order.display_id}`,
      name: customerName(order),
      phone: order.shipping_address?.phone || "",
      address: fullAddress(order),
      cod: codAmount(order),
      note: body.note ?? undefined,
      itemCount: items.reduce((n: number, i: any) => n + Number(i.quantity), 0) || 1,
      description: items.map((i: any) => `${i.product_title || i.title} x${i.quantity}`).join(", "),
    })
    const fulfillmentId = await shipWholeOrder(req.scope, order, {
      tracking_number: booking.tracking_code,
      tracking_url: booking.tracking_url,
    })
    const info = {
      name: courier,
      consignment_id: booking.consignment_id,
      tracking_code: booking.tracking_code,
      tracking_url: booking.tracking_url,
      status: "booked",
      courier_status: booking.raw_status || "", // never name metadata keys raw_* (Medusa treats them as numbers)
      fulfillment_id: fulfillmentId,
      booked_at: new Date().toISOString(),
    }
    await setOrderMeta(req.scope, order, {
      kc_courier: info,
      kc_confirmation: order.metadata?.kc_confirmation === "pending" ? "confirmed" : order.metadata?.kc_confirmation,
    })
    await sendSms(
      req.scope,
      orderPhone(order),
      SMS.shipped({ no: order.display_id, courier: NAMES[courier], tracking: booking.tracking_code, url: booking.tracking_url }),
      "order-shipped"
    )
    await emailOrder(req.scope, order.id, "shipped")
    res.json({ courier: info })
  } catch (e: any) {
    res.status(400).json({ message: e.message })
  }
}
