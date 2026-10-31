import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { isCounterOrder } from "../lib/counter-rules"
import { customerName, getOrder, isCod } from "../lib/orders"
import { TG, tellOwner } from "../lib/telegram"

/** New website order: one line to the owner's Telegram. Counter sales are left out; there are dozens a day. */
export default async function orderTelegram({ event, container }: SubscriberArgs<{ id: string }>) {
  const order = await getOrder(container, event.data.id)
  if (!order || isCounterOrder(order)) return
  const a = order.shipping_address || {}
  await tellOwner(TG.order({
    no: order.display_id, total: Number(order.total), cod: isCod(order), name: customerName(order),
    place: a.province || a.city || "", items: (order.items || []).length,
  }))
}

export const config: SubscriberConfig = { event: "order.placed" }
