import { MedusaContainer } from "@medusajs/framework/types"
import { cancelOrderWorkflow } from "@medusajs/medusa/core-flows"
import { SMS } from "./sms-texts"
import { getOrder, orderPhone, setOrderMeta } from "./orders"
import { sendSms } from "./sms"

export type Decision = "confirmed" | "cancelled"

/** Records a confirm/cancel decision (from the customer's SMS link or from staff after a call). */
export async function decideOrder(container: MedusaContainer, orderId: string, decision: Decision, by: "customer" | "staff", note?: string) {
  const order = await getOrder(container, orderId)
  if (!order) return null
  const current = order.metadata?.kc_confirmation
  if (current === decision) return order
  if (order.status === "canceled" && decision === "confirmed") return order
  if (decision === "cancelled") {
    if ((order.fulfillments || []).length) throw new Error("Order is already with the courier")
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
