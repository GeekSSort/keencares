import { MedusaContainer } from "@medusajs/framework/types"
import { cancelOrderWorkflow } from "@medusajs/medusa/core-flows"
import { SMS } from "./sms-texts"
import { getOrder, orderPhone, setOrderMeta } from "./orders"
import { sendSms } from "./sms"
import { canCancel, withOrderLock } from "./order-lifecycle"

export type Decision = "confirmed" | "cancelled"

/** Records a confirm/cancel decision (from the customer's SMS link or from staff after a call). */
export function decideOrder(container: MedusaContainer, orderId: string, decision: Decision, by: "customer" | "staff", note?: string) {
  // one change at a time per order: a cancel must not read "no parcel yet" while a booking is creating one (lib/order-lifecycle.ts)
  return withOrderLock(orderId, () => decideOrderNow(container, orderId, decision, by, note))
}

async function decideOrderNow(container: MedusaContainer, orderId: string, decision: Decision, by: "customer" | "staff", note?: string) {
  const order = await getOrder(container, orderId)
  if (!order) return null
  const current = order.metadata?.kc_confirmation
  if (current === decision) return order
  if (order.status === "canceled" && decision === "confirmed") return order
  if (decision === "cancelled") {
    const can = canCancel(order)
    if (!can.ok) throw new Error(can.reason)
    await cancelOrderWorkflow(container).run({ input: { order_id: order.id } })
  }
  await setOrderMeta(container, order, {
    kc_confirmation: decision,
    kc_confirmed_by: by,
    kc_confirmed_at: new Date().toISOString(),
    ...(note ? { kc_staff_note: note } : {}),
  })
  await sendSms(
    container,
    orderPhone(order),
    decision === "confirmed" ? SMS.orderConfirmed(order.display_id) : SMS.cancelled(order.display_id),
    `order-${decision}`
  )
  return order
}
