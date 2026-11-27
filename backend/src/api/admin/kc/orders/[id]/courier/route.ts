import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { SMS } from "../../../../../../lib/sms-texts"
import { bookParcel, CourierName } from "../../../../../../lib/couriers"
import { codAmount, customerName, fullAddress, getOrder, orderPhone, setOrderMeta, shipWholeOrder } from "../../../../../../lib/orders"
import { sendSms } from "../../../../../../lib/sms"
import { emailOrder } from "../../../../../../lib/emails"
import { canBook, resumableBooking, withOrderLock } from "../../../../../../lib/order-lifecycle"
import { CourierBookBodyType } from "../../validators"

const NAMES: Record<CourierName, string> = { steadfast: "Steadfast", pathao: "Pathao" }

/** Book the parcel with a courier, mark the order shipped and text the tracking number. */
export async function POST(req: MedusaRequest<CourierBookBodyType>, res: MedusaResponse) {
  const body = req.validatedBody
  const courier: CourierName = body.courier === "pathao" ? "pathao" : "steadfast" // no courier named = Steadfast, the default
  // one change at a time per order: a double click on Book used to call the courier twice, because "already booked" was checked before the
  // courier call and written after it (lib/order-lifecycle.ts)
  const result = await withOrderLock(req.params.id, async (): Promise<{ status: number; body: Record<string, unknown> }> => {
    const order = await getOrder(req.scope, req.params.id)
    if (!order) return { status: 404, body: { message: "Order not found" } }
    // a parcel the courier already holds but the shop did not finish recording: finish it, never book a second one
    const resume = resumableBooking(order)
    const can = resume ? ({ ok: true } as const) : canBook(order)
    if (!can.ok) return { status: 400, body: { message: can.reason } }

    let info: Record<string, any> | null = resume ? ({ ...order.metadata!.kc_courier } as Record<string, any>) : null
    try {
      if (!info) {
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
        info = {
          name: courier,
          consignment_id: booking.consignment_id,
          tracking_code: booking.tracking_code,
          tracking_url: booking.tracking_url,
          status: "booked",
          courier_status: booking.raw_status || "", // never name metadata keys raw_* (Medusa treats them as numbers)
          fulfillment_id: null,
          booked_at: new Date().toISOString(),
        }
        // the courier now holds a real parcel: write it down BEFORE anything else can fail
        await setOrderMeta(req.scope, order, {
          kc_courier: info,
          kc_confirmation: order.metadata?.kc_confirmation === "pending" ? "confirmed" : order.metadata?.kc_confirmation,
        })
      }
      const named = (info.name === "pathao" ? "pathao" : "steadfast") as CourierName
      // a fulfillment an earlier half-finished try already made is reused, not made again
      const existing = (order.fulfillments || [])[0]?.id as string | undefined
      const fulfillmentId =
        existing ??
        (await shipWholeOrder(req.scope, order, { tracking_number: String(info.tracking_code), tracking_url: info.tracking_url || undefined }))
      info = { ...info, fulfillment_id: fulfillmentId }
      await setOrderMeta(req.scope, order, { kc_courier: info })
      await sendSms(
        req.scope,
        orderPhone(order),
        SMS.shipped({ no: order.display_id, courier: NAMES[named], tracking: String(info.tracking_code), url: info.tracking_url || undefined }),
        "order-shipped"
      )
      await emailOrder(req.scope, order.id, "shipped")
      return { status: 200, body: { courier: info } }
    } catch (e: any) {
      // after the courier call the parcel exists: say so, so staff press Book again (it finishes the record) instead of booking another
      const held = info ? ` The parcel IS booked with ${NAMES[(info.name === "pathao" ? "pathao" : "steadfast") as CourierName]} (tracking ${info.tracking_code}); press Book again to finish recording it. Do not book it in the courier's panel.` : ""
      req.scope.resolve("logger").warn(`[courier] booking KC${order.display_id}: ${e.message}${held ? " (parcel already booked)" : ""}`)
      return { status: 400, body: { message: `${e.message}.${held}`.replace("..", ".") } }
    }
  })
  res.status(result.status).json(result.body)
}
