import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { countryPath, storefrontUrl } from "../lib/urls"
import { signToken } from "../lib/tokens"
import { SMS } from "../lib/sms-texts"
import { getOrder, isCod, orderPhone, setOrderMeta } from "../lib/orders"
import { sendSms } from "../lib/sms"
import { emailOrder } from "../lib/emails"
import { isCounterOrder } from "../lib/counter-rules"

/**
 * New order:
 *  - Cash on Delivery -> marked "pending" and the customer gets an SMS with a one-tap confirm link.
 *  - Paid online (SSLCommerz / bKash) -> confirmed straight away.
 */
export default async function orderPlaced({ event, container }: SubscriberArgs<{ id: string }>) {
  const order = await getOrder(container, event.data.id)
  if (!order) return
  // sold at the shop counter: already confirmed, paid and handed over, so nothing to text
  if (isCounterOrder(order)) return
  const cod = isCod(order)
  const confirmUrl = cod
    ? `${storefrontUrl()}/${countryPath()}/confirm/${order.id}?t=${signToken(order.id)}`
    : undefined
  await setOrderMeta(container, order, {
    // staff may already have acted on it (fast booking) — don't reset their decision
    ...(order.metadata?.kc_confirmation ? {} : { kc_confirmation: cod ? "pending" : "confirmed" }),
    kc_payment: cod ? "cod" : "prepaid",
  })
  await sendSms(
    container,
    orderPhone(order),
    SMS.orderPlaced({ no: order.display_id, total: Number(order.total), confirmUrl }),
    "order-placed"
  )
  await emailOrder(container, order.id, "placed")
}

export const config: SubscriberConfig = { event: "order.placed" }
