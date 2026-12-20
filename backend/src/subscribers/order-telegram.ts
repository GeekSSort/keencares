import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { isCounterOrder } from "../lib/counter-rules"
import { customerName, getOrder, isCod } from "../lib/orders"
import { TG, tellOwner } from "../lib/telegram"
import { FEED, tellAdmins } from "../lib/admin-feed"

/** New website order: one line to the owner's Telegram and to the admin's bell. Counter sales are left out; there are dozens a day. */
export default async function orderTelegram({ event, container }: SubscriberArgs<{ id: string }>) {
  const order = await getOrder(container, event.data.id)
  if (!order || isCounterOrder(order)) return
  const a = order.shipping_address || {}
  const o = {
    no: order.display_id, total: Number(order.total), cod: isCod(order), name: customerName(order),
    place: a.province || a.city || "", items: (order.items || []).length,
  }
  await tellAdmins(container, FEED.order(o))
  await tellOwner(TG.order(o))
}

export const config: SubscriberConfig = { event: "order.placed" }
